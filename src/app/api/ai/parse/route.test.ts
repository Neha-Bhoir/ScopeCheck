import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "./route";
import { consumeLimit } from "../../../../lib/server/accounts";
import { getAccount } from "../../../../lib/server/session";
import { sameOrigin } from "../../../../lib/server/session";

vi.mock("../../../../lib/server/accounts", () => ({ clientBucket: () => "test-ip", consumeLimit: vi.fn(), decryptKey: vi.fn() }));
vi.mock("../../../../lib/server/session", async (original) => {
  const real = await original<typeof import("../../../../lib/server/session")>();
  return { ...real, getAccount: vi.fn() };
});

const demo = { id: "demo:fixture", email: "demo@scopecheck.app", demo: true, plan: "pro" } as const;
const request = (text: string, origin = "http://localhost") => new Request("http://localhost/api/ai/parse", {
  method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ text }),
});

beforeEach(() => {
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

it("rejects cross-origin, anonymous, Free, blank and oversized requests without calling Gemini", async () => {
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  expect((await POST(request("Add login", "https://other.example"))).status).toBe(415);
  vi.mocked(getAccount).mockResolvedValueOnce(null);
  expect((await POST(request("Add login"))).status).toBe(401);
  vi.mocked(getAccount).mockResolvedValueOnce({ ...demo, plan: "free", demo: false });
  expect((await POST(request("Add login"))).status).toBe(403);
  expect((await POST(request("   "))).status).toBe(400);
  expect((await POST(request("x".repeat(8001)))).status).toBe(413);
  expect(fetcher).not.toHaveBeenCalled();
});

it("keeps the Gemini credential server-side and accepts only validated structured suggestions", async () => {
  const items = [{ text: "Add login", priority: "must-have", flags: [] }];
  const fetcher = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({ items }) }] } }] }));
  vi.stubGlobal("fetch", fetcher);
  const response = await POST(request("Add login"));
  expect(await response.json()).toEqual({ source: "ai", items });
  const [url, init] = fetcher.mock.calls[0];
  expect(url).not.toContain("fixture-secret");
  expect(new Headers(init.headers).get("x-goog-api-key")).toBe("fixture-secret");
  expect(JSON.parse(String(init.body)).contents).toEqual([{ role: "user", parts: [{ text: "Add login" }] }]);
  expect(consumeLimit).toHaveBeenCalledWith("parse:test-ip", 15);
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
