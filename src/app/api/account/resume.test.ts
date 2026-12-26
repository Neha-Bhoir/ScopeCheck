import { afterEach, expect, it, vi } from "vitest";
import { currentAccount, issueSession, readSessionToken } from "../../../lib/server/accounts";
import { POST } from "./route";

const jar = vi.hoisted(() => ({ get: vi.fn(), set: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => jar }));
vi.mock("../../../lib/server/accounts", async importOriginal => ({
  ...await importOriginal<typeof import("../../../lib/server/accounts")>(),
  currentAccount: vi.fn(),
}));
afterEach(() => { vi.resetAllMocks(); vi.unstubAllEnvs(); });

async function resume(installed = true, origin = "https://scopecheck.example") {
  return POST(new Request("https://scopecheck.example/api/account", {
    method: "POST", body: JSON.stringify({action:"resume"}),
    headers: { origin, "content-type": "application/json", "x-scopecheck-app": installed ? "standalone" : "browser" },
  }));
}

it("does not renew missing, expired or revoked accounts or allow cross-origin resume", async () => {
  expect((await resume(true, "https://elsewhere.example")).status).toBe(403);
  vi.mocked(currentAccount).mockResolvedValue(null);
  expect(await (await resume()).json()).toEqual({ signedIn: false });
  jar.get.mockReturnValue({ value: "revoked" });
  expect(await (await resume()).json()).toEqual({ signedIn: false });
  expect(jar.set).not.toHaveBeenCalled();
});

it("renews only a verified registered app session without returning identity data", async () => {
  vi.stubEnv("SCOPECHECK_SESSION_SECRET", "test-secret-with-thirty-two-or-more-characters");
  const account = { id: "abc", demo: false, email: "test@example.com", plan: "free" } as const;
  jar.get.mockReturnValue({ value: issueSession("account:test:abc") });
  vi.mocked(currentAccount).mockResolvedValueOnce({ ...account, demo: true }).mockResolvedValue(account);
  await resume();
  await resume(false);
  expect(jar.set).not.toHaveBeenCalled();
  expect(await (await resume()).json()).toEqual({ signedIn:true });
  expect(jar.set.mock.calls[0][2]).toMatchObject({ httpOnly:true, maxAge:90*86400 });
  expect(readSessionToken(jar.set.mock.calls[0][1])).toBe("account:test:abc");
});
