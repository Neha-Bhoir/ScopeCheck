import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "./route";
import { consumeLimit } from "../../../../lib/server/accounts";
import { passwordResetConfig } from "../../../../lib/server/password-reset-mail";
import { resetCookie } from "../../../../lib/server/password-reset";

const state = vi.hoisted(() => ({
  jar: { set: vi.fn(), get: vi.fn(), delete: vi.fn() },
  requestCode: vi.fn(), verifyCode: vi.fn(), resetPassword: vi.fn(),
}));
vi.mock("next/headers", () => ({ cookies: async () => state.jar }));
vi.mock("../../../../lib/server/accounts", async (original) => ({ ...await original<typeof import("../../../../lib/server/accounts")>(), consumeLimit: vi.fn() }));
vi.mock("../../../../lib/server/password-reset-mail", () => ({ passwordResetConfig: vi.fn(), sendPasswordResetMail: vi.fn(), mailTimeout: 0 }));
vi.mock("../../../../lib/server/password-reset", async (original) => ({
  ...await original<typeof import("../../../../lib/server/password-reset")>(),
  createPasswordResetService: () => ({ requestCode: state.requestCode, verifyCode: state.verifyCode, resetPassword: state.resetPassword }),
}));

const email = "test@example.test";
const token = "a".repeat(43);
const request = (body: Record<string, unknown>, origin = "https://scopecheck.example") => new Request("https://scopecheck.example/api/account/password-reset", {
  method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body),
});
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(passwordResetConfig).mockReturnValue({ secret: "fixture-secret".repeat(4), provider: "resend", apiKey: "fixture-key", from: "no-reply@example.test" });
  vi.mocked(consumeLimit).mockResolvedValue(true);
  state.verifyCode.mockResolvedValue(token);
  state.resetPassword.mockResolvedValue(true);
  state.jar.get.mockReturnValue({ value: token });
});

it("rejects disabled, cross-origin, oversized and invalid requests without sending email", async () => {
  expect((await POST(request({ action: "request", email }, "https://other.example"))).status).toBe(403);
  vi.mocked(passwordResetConfig).mockReturnValueOnce(null);
  expect((await POST(request({ action: "request", email }))).status).toBe(503);
  expect((await POST(request({ action: "request", email: "invalid" }))).status).toBe(400);
  expect((await POST(request({ action: "request", email, value: "x".repeat(5000) }))).status).toBe(413);
  expect(state.requestCode).not.toHaveBeenCalled();
});

it("acknowledges requests generically even if limited and does not expose email credentials or codes", async () => {
  const first = await POST(request({ action: "request", email }));
  vi.mocked(consumeLimit).mockResolvedValueOnce(false);
  const limited = await POST(request({ action: "request", email: "unknown@example.test" }));
  expect(first.status).toBe(202);
  const body = await first.json();
  expect(await limited.json()).toEqual(body);
  expect(state.requestCode).toHaveBeenCalledTimes(1);
  expect(state.requestCode).toHaveBeenCalledWith(email);
  expect(JSON.stringify(body)).not.toContain("fixture-key");
  expect(consumeLimit).toHaveBeenCalledWith("password-reset:request:daily", 40, expect.any(Number), 86_400_000);
});

it("keeps reset authorization in a scoped HttpOnly cookie and clears it only after a successful reset", async () => {
  state.verifyCode.mockResolvedValueOnce(null);
  const invalid = await POST(request({ action: "verify", email, code: "000000" }));
  expect(invalid.status).toBe(400);
  expect(await invalid.json()).toEqual({ error: "Invalid or expired code." });
  expect(state.jar.set).not.toHaveBeenCalled();
  const verified = await POST(request({ action: "verify", email, code: "123456" }));
  expect(await verified.json()).toEqual({ ok: true });
  expect(state.jar.set).toHaveBeenCalledWith(resetCookie, token, expect.objectContaining({ httpOnly: true, sameSite: "strict", path: "/api/account/password-reset" }));
  expect((await POST(request({ action: "reset", email, password: "new-password", confirmation: "different" }))).status).toBe(400);
  state.resetPassword.mockResolvedValueOnce(false);
  const reset = { action: "reset", email, password: "new-password", confirmation: "new-password" };
  expect((await POST(request(reset))).status).toBe(400);
  expect(state.jar.delete).not.toHaveBeenCalled();
  expect((await POST(request(reset))).status).toBe(200);
  expect(state.resetPassword).toHaveBeenLastCalledWith(email, token, "new-password", "new-password");
  expect(state.jar.set).toHaveBeenLastCalledWith(resetCookie, "", expect.objectContaining({ maxAge: 0 }));
  expect(state.jar.delete).toHaveBeenCalledWith("scopecheck_session");
});
