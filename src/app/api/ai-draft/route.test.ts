import { afterEach, expect, it, vi } from "vitest";
import { POST } from "./route";

function configure() {
  vi.stubEnv("AI_DRAFT_ENABLED", "true");
  vi.stubEnv("AI_DRAFT_PROTECTED", "true");
  vi.stubEnv("GEMINI_API_KEY", "placeholder-test-key");
  vi.stubEnv("GEMINI_MODEL", "gemini-3.1-flash-lite");
}

const notes = "[17:20] Priya: Hi we need homepag contact form with name and email and login. If possible dark mode later. Make homepage modern.";
const items = [
  { text: "Homepage with a modern design", priority: "must-have", flags: ["vague"] },
  { text: "Contact form with name and email", priority: "must-have", flags: [] },
  { text: "Login", priority: "must-have", flags: [] },
  { text: "Dark mode", priority: "nice-to-have", flags: [] },
];

const post = (text: string) => POST(new Request("http://localhost/api/ai-draft", {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }),
}));

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it.each([notes, "Namaste contact form mein naam aur email chahiye aur login bhi, dark mode ho sake toh baad mein"])("sends only reviewed text and returns structured mock suggestions", async (text) => {
  configure();
  const provider = vi.fn(async (_url: string, _init: RequestInit) => Response.json({
    candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({ items }) }] } }],
  }));
  vi.stubGlobal("fetch", provider);
  const response = await post(text);
  expect(await response.json()).toEqual({ items });
  const [url, init] = provider.mock.calls[0];
  expect(url).toContain("/gemini-3.1-flash-lite:generateContent");
  expect(url).not.toContain("placeholder-test-key");
  const body = JSON.parse(String(init.body));
  expect(body.contents).toEqual([{ role: "user", parts: [{ text }] }]);
  expect(body.generationConfig.responseMimeType).toBe("application/json");
  expect(body.tools).toBeUndefined();
  expect(provider).toHaveBeenCalledTimes(1);
});

it("rejects disabled, missing credentials, blank and oversized requests without calling Gemini", async () => {
  const provider = vi.fn();
  vi.stubGlobal("fetch", provider);
  configure();
  vi.stubEnv("AI_DRAFT_ENABLED", "false");
  expect((await post(notes)).status).toBe(404);
  configure();
  vi.stubEnv("GEMINI_API_KEY", "");
  expect((await post(notes)).status).toBe(503);
  configure();
  expect((await post(" \u200b ")).status).toBe(400);
  expect((await post("x".repeat(6001))).status).toBe(413);
  expect(provider).not.toHaveBeenCalled();
});

it("requires explicit deployment protection in production", async () => {
  configure();
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("AI_DRAFT_PROTECTED", "false");
  const provider = vi.fn();
  vi.stubGlobal("fetch", provider);
  expect((await post(notes)).status).toBe(404);
  expect(provider).not.toHaveBeenCalled();
});

it("returns an empty result without inventing items when the provider finds no requirements", async () => {
  configure();
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({
    candidates: [{ finishReason: "STOP", content: { parts: [{ text: '{"items":[]}' }] } }],
  })));
  const response = await post("नमस्ते, धन्यवाद।");
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ items: [] });
});

it.each([429, 504, 502])("returns an actionable %i without leaking upstream details or retrying", async (status) => {
  configure();
  const provider = vi.fn(async () => {
    if (status === 504) throw new DOMException("private timeout detail", "TimeoutError");
    if (status === 429) return new Response("private quota detail", { status });
    return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: "private malformed output" }] } }] });
  });
  vi.stubGlobal("fetch", provider);
  const response = await post(notes);
  expect(response.status).toBe(status);
  const { error } = await response.json();
  expect(error).toMatch(/Generate checklist/);
  expect(error).not.toMatch(/private/);
  expect(provider).toHaveBeenCalledTimes(1);
});
