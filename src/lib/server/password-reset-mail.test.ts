import { afterEach, expect, it, vi } from "vitest";
import { passwordResetConfig, sendPasswordResetMail } from "./password-reset-mail";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it("requires explicit configuration and never sends provider credentials to the user", () => {
  vi.stubEnv("PASSWORD_RESET_ENABLED", "true");
  vi.stubEnv("DATABASE_URL", "postgres://fixture.invalid/database");
  vi.stubEnv("PASSWORD_RESET_SECRET", "a".repeat(32));
  vi.stubEnv("PASSWORD_RESET_PROVIDER", "resend");
  vi.stubEnv("RESEND_API_KEY", "");
  vi.stubEnv("PASSWORD_RESET_FROM", "ScopeCheck <no-reply@example.test>");
  expect(passwordResetConfig()).toBeNull();
  vi.stubEnv("RESEND_API_KEY", "fixture-key");
  expect(passwordResetConfig()?.apiKey).toBe("fixture-key");
  vi.stubEnv("PASSWORD_RESET_ENABLED", "false");
  expect(passwordResetConfig()).toBeNull();
});

it("sends only the necessary transactional email through a bounded, server-side request", async () => {
  const fetcher = vi.fn(async (_url: string, _init: RequestInit) => new Response(null, { status: 200 }));
  vi.stubGlobal("fetch", fetcher);
  await sendPasswordResetMail({ provider: "resend", apiKey: "fixture-key", from: "no-reply@example.test" }, "test@example.test", { type: "code", code: "123456" });
  const [url, init] = fetcher.mock.calls[0];
  expect(url).toBe("https://api.resend.com/emails");
  expect(new Headers(init.headers).get("Authorization")).toBe("Bearer fixture-key");
  expect(JSON.parse(String(init.body))).toMatchObject({ to: ["test@example.test"], text: expect.stringContaining("123456") });
  expect(String(init.body)).not.toContain("fixture-key");
  expect(init.redirect).toBe("error");
});

it("uses Brevo only when explicitly configured and sends a plain transactional message", async () => {
  vi.stubEnv("PASSWORD_RESET_ENABLED", "true");
  vi.stubEnv("DATABASE_URL", "postgres://fixture.invalid/database");
  vi.stubEnv("PASSWORD_RESET_SECRET", "a".repeat(32));
  vi.stubEnv("PASSWORD_RESET_PROVIDER", "brevo");
  vi.stubEnv("BREVO_API_KEY", "fixture-brevo-key");
  vi.stubEnv("PASSWORD_RESET_FROM", "sender@example.test");
  const config = passwordResetConfig()!;
  expect(config.provider).toBe("brevo");
  const fetcher = vi.fn(async (_url: string, _init: RequestInit) => new Response(null, { status: 201 }));
  vi.stubGlobal("fetch", fetcher);
  await sendPasswordResetMail(config, "test@example.test", { type: "code", code: "123456" });
  const [url, init] = fetcher.mock.calls[0];
  expect(url).toBe("https://api.brevo.com/v3/smtp/email");
  expect(new Headers(init.headers).get("api-key")).toBe("fixture-brevo-key");
  expect(JSON.parse(String(init.body))).toMatchObject({ sender: { name: "ScopeCheck", email: "sender@example.test" }, to: [{ email: "test@example.test" }], textContent: expect.stringContaining("123456") });
  expect(String(init.body)).not.toContain("fixture-brevo-key");
  vi.stubEnv("BREVO_API_KEY", "");
  expect(passwordResetConfig()).toBeNull();
});

it("reports provider failures using status only, without any credentials, email addresses or codes", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.stubGlobal("fetch", vi.fn(async () => new Response("private response", { status: 403 })));
  try {
    await expect(sendPasswordResetMail({ provider: "brevo", apiKey: "fixture-key", from: "sender@example.test" }, "test@example.test", { type: "code", code: "123456" })).rejects.toThrow("Password recovery email delivery failed.");
    expect(warn).toHaveBeenCalledWith("Password recovery email rejected by provider", { provider: "brevo", status: 403 });
  } finally { warn.mockRestore(); }
});
