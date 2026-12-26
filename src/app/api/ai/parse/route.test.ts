import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET, POST } from "./route";
import { consumeLimit, readAiTrial, reserveAiTrial, releaseAiTrial } from "../../../../lib/server/accounts";
import { getAccount } from "../../../../lib/server/session";
import { sameOrigin } from "../../../../lib/server/session";

vi.mock("../../../../lib/server/accounts", () => ({ clientBucket: () => "test-ip", consumeLimit: vi.fn(), readAiTrial: vi.fn(), reserveAiTrial: vi.fn(), releaseAiTrial: vi.fn() }));
vi.mock("../../../../lib/server/session", async (original) => {
  const real = await original<typeof import("../../../../lib/server/session")>();
  return { ...real, getAccount: vi.fn() };
});

const demo = { id: "demo:fixture", email: "demo@scopecheck.app", demo: true, plan: "pro" } as const;
const request = (text: string, origin = "http://localhost") => new Request("http://localhost/api/ai/parse", {
  method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ text }),
});

const free = { id: "free-fixture", email: "free@example.com", demo: false, plan: "free" } as const;

beforeEach(() => {
  vi.mocked(readAiTrial).mockResolvedValue(5);
  vi.mocked(reserveAiTrial).mockResolvedValue(true);
  vi.mocked(releaseAiTrial).mockResolvedValue(undefined);
  vi.mocked(getAccount).mockResolvedValue(demo);
  vi.mocked(consumeLimit).mockResolvedValue(true);
  vi.stubEnv("GEMINI_API_KEY", "fixture-secret");
  vi.stubEnv("GEMINI_MODEL", "gemini-3.1-flash-lite");
  vi.stubEnv("AI_DRAFT_ENABLED", "true");
  vi.stubEnv("AI_DRAFT_PROTECTED", "true");
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

it("accepts the actual host header when Next normalizes a loopback URL", () => {
  const request = new Request("http://localhost:3000/api/ai/parse", { headers: { host: "127.0.0.1:3000", origin: "http://127.0.0.1:3000" } });
  expect(sameOrigin(request)).toBe(true);
});

it("rejects cross-origin, anonymous, blank and oversized requests without calling Gemini", async () => {
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  expect((await POST(request("Add login", "https://other.example"))).status).toBe(415);
  vi.mocked(getAccount).mockResolvedValueOnce(null);
  expect((await POST(request("Add login"))).status).toBe(401);
  expect((await POST(request("   "))).status).toBe(400);
  expect((await POST(request("x".repeat(8001)))).status).toBe(413);
  expect(fetcher).not.toHaveBeenCalled();
});

it("keeps the Gemini credential server-side and accepts only validated structured suggestions", async () => {
  vi.stubEnv("GEMINI_MODEL", undefined);
  const items = [{ text: "Add login", priority: "high", flags: [] }];
  const fetcher = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({ items }) }] } }] }));
  vi.stubGlobal("fetch", fetcher);
  const response = await POST(request("Add login"));
  expect(await response.json()).toEqual({ source: "ai", items });
  const [url, init] = fetcher.mock.calls[0];
  expect(url).toContain("/models/gemini-3.5-flash-lite:generateContent");
  expect(url).not.toContain("fixture-secret");
  expect(new Headers(init.headers).get("x-goog-api-key")).toBe("fixture-secret");
  expect(JSON.parse(String(init.body)).contents).toEqual([{ role: "user", parts: [{ text: "Add login" }] }]);
  expect(JSON.parse(String(init.body)).generationConfig).not.toHaveProperty("candidateCount");
  expect(consumeLimit).toHaveBeenCalledWith("parse:test-ip", 15);
});

it("sends messy conversations intact with server-side extraction examples and returns structured requirements", async () => {
  const notes = "[10:42] A: hi crm bnana hai lead name phone budget ke sath aur agent assign kro. Excel export urgent. assign agent mat bhulna. WhatsApp later";
  const items = [
    { text: "Create leads with name, phone and budget", priority: "high", flags: [] },
    { text: "Assign leads to agents", priority: "high", flags: [] },
    { text: "Export leads to Excel", priority: "urgent", flags: [] },
    { text: "Integrate WhatsApp", priority: "medium", flags: [] },
  ];
  const fetcher = vi.fn(async (_url: string, _init: RequestInit) => Response.json({
    candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({ items }) }] } }],
  }));
  vi.stubGlobal("fetch", fetcher);
  expect(await (await POST(request(notes))).json()).toEqual({ source: "ai", items });
  const body = JSON.parse(String(fetcher.mock.calls[0][1].body));
  expect(body.contents[0].parts[0].text).toBe(notes);
  expect(body.systemInstruction.parts[0].text).toContain("few-shot examples");
  expect(body.systemInstruction.parts[0].text).toContain("Hinglish");
  expect(body.generationConfig.responseJsonSchema.properties.items.maxItems).toBe(24);
});

it("distinguishes a provider configuration rejection from a timeout without exposing provider details", async () => {
  vi.mocked(getAccount).mockResolvedValue(free);
  const fetcher = vi.fn()
    .mockResolvedValueOnce(new Response("fixture-secret private payload", { status: 400 }))
    .mockRejectedValueOnce(new DOMException("private timeout", "TimeoutError"));
  vi.stubGlobal("fetch", fetcher);
  const rejected = await POST(request("Add login"));
  expect(await rejected.json()).toMatchObject({ source: "local", reason: "AI_CONFIGURATION" });
  const timedOut = await POST(request("Add login"));
  const body = await timedOut.json();
  expect(body).toMatchObject({ source: "local", reason: "AI_TIMEOUT" });
  expect(JSON.stringify(body)).not.toContain("private");
  expect(releaseAiTrial).toHaveBeenCalledTimes(2);
});

it("returns local suggestions on quota failure, limiter denial, malformed output, and missing key", async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(new Response("private provider details", { status: 429 }))
    .mockResolvedValueOnce(Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: '{"items":[{"priority":"bad"}]}' }] } }] }));
  vi.stubGlobal("fetch", fetcher);
  const quota = await POST(request("Add login"));
  expect(quota.status).toBe(429);
  expect(await quota.json()).toMatchObject({ source: "local", items: [{ text: "Add login" }] });
  vi.mocked(consumeLimit).mockResolvedValueOnce(false);
  expect((await POST(request("Add login"))).status).toBe(429);
  expect(await (await POST(request("Add login"))).json()).toMatchObject({ source: "local" });
  vi.stubEnv("GEMINI_API_KEY", "");
  expect(await (await POST(request("Add login"))).json()).toMatchObject({ source: "local", notice: "Using local parser" });
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it("uses the admin key for Free, reports quota, and blocks exhausted accounts before Gemini", async () => {
  vi.mocked(getAccount).mockResolvedValue(free);
  const items = [{ text: "Add login", priority: "high", flags: [] }];
  const fetcher = vi.fn(async () => Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({ items }) }] } }] }));
  vi.stubGlobal("fetch", fetcher);
  expect(await (await GET(request("unused"))).json()).toEqual({ remaining: 5 });
  expect(await (await POST(request("Add login"))).json()).toEqual({ source: "ai", items });
  expect(reserveAiTrial).toHaveBeenCalledWith(free.id);
  expect(releaseAiTrial).not.toHaveBeenCalled();
  vi.mocked(reserveAiTrial).mockResolvedValue(false);
  const exhausted = await POST(request("Add login"));
  expect(exhausted.status).toBe(403);
  expect(await exhausted.json()).toMatchObject({ code: "AI_TRIAL_EXHAUSTED" });
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it("returns a Free credit when the provider fails", async () => {
  vi.mocked(getAccount).mockResolvedValue(free);
  vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 429 })));
  expect(await (await POST(request("Add login"))).json()).toMatchObject({ source: "local" });
  expect(releaseAiTrial).toHaveBeenCalledWith(free.id);
});

it("masks actual sensitive values before provider extraction and returns private requirements separately", async () => {
  const items = [
    { text: "Add login", priority: "high", flags: [] },
    { text: "Send reports to [private detail]", priority: "high", flags: [] },
  ];
  const fetcher = vi.fn(async (_url: string, _init: RequestInit) => Response.json({
    candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({ items }) }] } }],
  }));
  vi.stubGlobal("fetch", fetcher);
  const response = await POST(request("Add login and send reports to client@example.test"));
  expect(await response.json()).toEqual({
    source: "ai",
    items: [items[0]],
    reviewItems: [{ ...items[1], text: "Send reports to specified private detail" }],
  });
  const prompt = JSON.parse(String(fetcher.mock.calls[0][1].body));
  expect(prompt.contents[0].parts[0].text).toBe("Add login and send reports to [private detail]");
  expect(JSON.stringify(prompt)).not.toContain("client@example.test");
});

it("repairs a partial response for the homepage email without billing a second call", async () => {
  const brief = "Hi team, hope you're well. Please refresh the homepage for mobile and desktop, keeping our existing logo. We'll supply copy and photos. There are three product pages to build too. Oh, and navigation must be keyboard accessible. Add a contact form with validation and a confirmation message. The blog can wait; it's not in this phase. One more thing: basic page-view tracking, but no reporting dashboard. English only for launch; translations and online payments are out of scope. Please send a draft by Jan 15, with one revision after feedback. Thanks!";
  const work = [
    "Refresh the homepage for mobile and desktop with the existing logo",
    "Build three product pages",
    "Make navigation keyboard accessible",
    "Add a contact form with validation and a confirmation message",
    "Track basic page views",
    "Launch in English only",
  ];
  const items = [...work,"Blog is not in this phase","Build a reporting dashboard","Add translations","Integrate online payments","Supply copy and photos"]
    .map(text=>({text,priority:"high",flags:[]}));
  const fetcher = vi.fn(async (_url:string,_init:RequestInit)=>Response.json({
    candidates:[{finishReason:"STOP",content:{parts:[{text:JSON.stringify({items})}]}}],
  }));
  vi.stubGlobal("fetch",fetcher);
  const result=await (await POST(request(brief))).json();
  expect(result.source).toBe("ai");
  expect(result.items.map((i:{text:string})=>i.text)).toEqual([...work,"Send a draft by Jan 15","Complete one revision after feedback"]);
  expect(fetcher).toHaveBeenCalledTimes(1);
  const payload=JSON.parse(String(fetcher.mock.calls[0][1].body));
  expect(payload.contents[0].parts[0].text).toBe(brief);
  expect(payload.systemInstruction.parts[0].text).toMatch(/revision count/i);
});
