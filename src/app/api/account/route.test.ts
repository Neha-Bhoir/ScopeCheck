import { afterEach, expect, it, vi } from "vitest";
import { POST } from "./route";

afterEach(() => vi.unstubAllEnvs());

it("rejects the old upgrade action without issuing a session", async () => {
  const response = await POST(request("upgrade"));
  expect(response.status).toBe(403);
  expect(response.headers.get("set-cookie")).toBeNull();
});

it("rejects attempts to set a personal provider key", async () => {
  expect((await POST(request("settings"))).status).toBe(410);
});

function request(action: string) {
  return new Request("https://scopecheck.example/api/account", {
    method: "POST", headers: { origin: "https://scopecheck.example", "content-type": "application/json" },
    body: JSON.stringify({ action }),
  });
}

it("opens a browser-only demo with no session cookie when production secrets are missing", async () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("SCOPECHECK_SESSION_SECRET", "");
  vi.stubEnv("DATABASE_URL", "");
  const result = await POST(request("demo"));
  expect(result.status).toBe(200);
  expect(result.headers.get("set-cookie")).toBeNull();
  expect(await result.json()).toEqual({ ok: true, localDemo: true });
  expect((await POST(request("signup"))).status).toBe(503);
});
