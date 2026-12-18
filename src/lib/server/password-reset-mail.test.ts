import { afterEach, expect, it, vi } from "vitest";
import { passwordResetConfig, sendPasswordResetMail } from "./password-reset-mail";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it("requires explicit configuration and never sends provider credentials to the user", () => {
  vi.stubEnv("PASSWORD_RESET_ENABLED", "true");
  vi.stubEnv("DATABASE_URL", "postgres://fixture.invalid/database");
  vi.stubEnv("PASSWORD_RESET_SECRET", "a".repeat(32));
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
  await sendPasswordResetMail({ apiKey: "fixture-key", from: "no-reply@example.test" }, "test@example.test", { type: "code", code: "123456" });
  const [url, init] = fetcher.mock.calls[0];
  expect(url).toBe("https://api.resend.com/emails");
  expect(new Headers(init.headers).get("Authorization")).toBe("Bearer fixture-key");
  expect(JSON.parse(String(init.body))).toMatchObject({ to: ["test@example.test"], text: expect.stringContaining("123456") });
  expect(String(init.body)).not.toContain("fixture-key");
  expect(init.redirect).toBe("error");
});
