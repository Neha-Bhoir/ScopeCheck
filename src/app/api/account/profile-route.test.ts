import { beforeEach, expect, it, vi } from "vitest";
import { matchesOwnerEmail, signInOwner } from "../../../lib/server/admin-auth";
import { POST } from "./route";
import { authenticate, changeAccountPassword, consumeLimit, currentAccount, deleteAccount, updateAccountProfile } from "../../../lib/server/accounts";
import { validateProfile } from "../../../lib/account-profile";

const jar = vi.hoisted(() => ({ get: vi.fn(), set: vi.fn(), delete: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => jar }));
vi.mock("../../../lib/server/accounts", async (original) => ({
  ...await original<typeof import("../../../lib/server/accounts")>(),
  currentAccount: vi.fn(), consumeLimit: vi.fn(), authenticate: vi.fn(),
  updateAccountProfile: vi.fn(), deleteAccount: vi.fn(),
  changeAccountPassword: vi.fn(),
}));

vi.mock("../../../lib/server/admin-auth",()=>({matchesOwnerEmail:vi.fn(),signInOwner:vi.fn(),adminCookie:"owner"}));
const account = { id: "fixture-id", email: "fixture@example.test", plan: "free", demo: false } as const;
const profile = validateProfile({ firstName: "Test", lastName: "User" });
const request = (body: Record<string, unknown>, origin = "https://scopecheck.example") => new Request("https://scopecheck.example/api/account", {
  method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body),
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(currentAccount).mockResolvedValue(account);
  vi.mocked(consumeLimit).mockResolvedValue(true);
  vi.mocked(updateAccountProfile).mockResolvedValue(profile);
  vi.mocked(deleteAccount).mockResolvedValue(undefined);
  vi.mocked(authenticate).mockResolvedValue("account:fixture");
  vi.mocked(changeAccountPassword).mockResolvedValue("account:fixture:renewed");
});

it("blocks unauthenticated and demo password changes and renews the cookie only after validation succeeds", async () => {
  const data = { action: "change-password", currentPassword: "old-password", newPassword: "new-password", confirmation: "new-password" };
  vi.mocked(currentAccount).mockResolvedValueOnce(null);
  expect((await POST(request(data))).status).toBe(401);
  vi.mocked(currentAccount).mockResolvedValueOnce({ ...account, demo: true });
  expect((await POST(request(data))).status).toBe(403);
  vi.mocked(consumeLimit).mockResolvedValueOnce(false);
  expect((await POST(request(data))).status).toBe(429);
  vi.mocked(changeAccountPassword).mockRejectedValueOnce(Error("Current password is incorrect."));
  expect((await POST(request(data))).status).toBe(400);
  expect(jar.set).not.toHaveBeenCalled();
  expect((await POST(request(data))).status).toBe(200);
  expect(changeAccountPassword).toHaveBeenCalledWith(account, "old-password", "new-password", "new-password");
  expect(jar.set).toHaveBeenCalledWith("scopecheck_session", expect.any(String), expect.objectContaining({ httpOnly: true, sameSite: "lax" }));
});

it("requires authentication and rejects cross-origin, demo and invalid profile updates", async () => {
  expect((await POST(request({ action: "profile", profile }, "https://other.example"))).status).toBe(403);
  vi.mocked(currentAccount).mockResolvedValueOnce(null);
  expect((await POST(request({ action: "profile", profile }))).status).toBe(401);
  vi.mocked(currentAccount).mockResolvedValueOnce({ ...account, demo: true });
  expect((await POST(request({ action: "profile", profile }))).status).toBe(403);
  expect((await POST(request({ action: "profile", profile: { firstName: "" } }))).status).toBe(400);
  expect((await POST(request({ action: "profile", profile, id: "someone-else" }))).status).toBe(400);
  expect(updateAccountProfile).not.toHaveBeenCalled();
  const response = await POST(request({ action: "profile", profile }));
  expect(await response.json()).toEqual({ ok: true, profile });
  expect(updateAccountProfile).toHaveBeenCalledWith(account, profile);
});

it("requires both names at signup and forwards only approved profile fields", async () => {
  const input = { action: "signup", email: account.email, password: "fixture-password" };
  expect((await POST(request(input))).status).toBe(400);
  expect(authenticate).not.toHaveBeenCalled();
  expect((await POST(request({ ...input, firstName: "Test", lastName: "User", plan: "pro" }))).status).toBe(200);
  expect(authenticate).toHaveBeenCalledWith(account.email, "fixture-password", true, profile);
});

it("requires confirmation and current credentials, rate limits attempts, and clears the session only after successful deletion", async () => {
  const data = { action: "delete-account", password: "fixture-password", confirmation: "DELETE" };
  expect((await POST(request({ ...data, confirmation: "yes" }))).status).toBe(400);
  vi.mocked(consumeLimit).mockResolvedValueOnce(false);
  expect((await POST(request(data))).status).toBe(429);
  vi.mocked(deleteAccount).mockRejectedValueOnce(Error("Current password is incorrect."));
  expect((await POST(request(data))).status).toBe(400);
  expect(jar.delete).not.toHaveBeenCalled();
  expect((await POST(request(data))).status).toBe(200);
  expect(deleteAccount).toHaveBeenCalledWith(account, "fixture-password");
  expect(jar.delete).toHaveBeenCalledWith("scopecheck_session");
});

it("routes email admin IDs from shared login with the same owner limits and a separate cookie",async()=>{
  const credentials={action:"login",email:" Owner@example.test ",password:"synthetic-password"};
  vi.mocked(authenticate).mockRejectedValue(Error("Email or password is incorrect."));
  vi.mocked(matchesOwnerEmail).mockResolvedValueOnce(false).mockResolvedValue(true);
  expect((await POST(request(credentials))).status).toBe(400);
  expect(signInOwner).not.toHaveBeenCalled();
  vi.mocked(consumeLimit).mockResolvedValueOnce(true).mockResolvedValueOnce(false);
  expect((await POST(request(credentials))).status).toBe(429);
  expect(signInOwner).not.toHaveBeenCalled();
  expect((await POST(request(credentials))).status).toBe(400);
  expect(jar.set).not.toHaveBeenCalled();
  vi.mocked(signInOwner).mockResolvedValue("private");
  expect(await (await POST(request(credentials))).json()).toEqual({ok:true,admin:true});
  expect(signInOwner).toHaveBeenCalledWith("owner@example.test",credentials.password);
  expect(jar.set).toHaveBeenCalledWith("owner","private",expect.objectContaining({httpOnly:true,sameSite:"strict"}));
});
