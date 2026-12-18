import { expect, it, vi } from "vitest";
import { postgresResetStore } from "./password-reset-store";
import { createPasswordResetService } from "./password-reset";

const fixture = vi.hoisted(() => ({
  row: null as Record<string, unknown> | null,
  version: null as string | null,
  password: "",
  calls: [] as string[],
}));

vi.mock("./accounts", async (original) => {
  const actual = await original<typeof import("./accounts")>();
  const query = (parts: TemplateStringsArray, ...values: unknown[]) => {
    const statement = parts.join("?").replace(/\s+/g, " ").trim();
    fixture.calls.push(statement);
    if (statement.startsWith("CREATE TABLE")) return { simple: async () => [] };
    if (statement.startsWith("SELECT id,")) return [{ id: "account-id", version: fixture.version }];
    if (statement.startsWith("SELECT account_id")) return fixture.row ? [fixture.row] : [];
    if (statement.startsWith("INSERT INTO scopecheck_rate_limits")) return [{ bucket: "fixture" }];
    if (statement.startsWith("INSERT INTO scopecheck_password_resets")) {
      fixture.row = {
        accountId: values[1], accountVersion: values[2], codeDigest: values[3], issuedAt: String(values[4]),
        expiresAt: String(values[5]), attempts: values[6], authorizationDigest: values[7],
        authorizationExpiresAt: values[8] === null ? null : String(values[8]),
        failureWindowStartedAt: values[9] === null ? null : String(values[9]),
        blockedUntil: values[10] === null ? null : String(values[10]),
      };
      return [];
    }
    if (statement.startsWith("UPDATE scopecheck_accounts")) {
      const patch = values[0] as { password: string; sessionVersion: string };
      fixture.password = patch.password; fixture.version = patch.sessionVersion;
      return [{ id: "account-id" }];
    }
    if (statement.startsWith("DELETE FROM scopecheck_password_resets")) { fixture.row = null; return []; }
    throw Error("Unexpected SQL");
  };
  const sql = Object.assign(query, { json: (value: unknown) => value });
  return {
    ...actual,
    accountDatabase: async () => Object.assign(sql, {
      begin: async (work: (transaction: typeof sql) => Promise<unknown>) => {
        fixture.calls.push("BEGIN");
        const value = await work(sql);
        fixture.calls.push("COMMIT");
        return value;
      },
    }),
  };
});

it("locks account and challenge rows and consumes authorization with the password update in one transaction", async () => {
  let code = "";
  const service = createPasswordResetService(postgresResetStore, "test-secret".repeat(4), async (_, message) => {
    if (message.type === "code") code = message.code;
  }, () => 1000);
  await service.requestCode("test@example.test");
  expect(fixture.row?.codeDigest).not.toBe(code);
  const token = (await service.verifyCode("test@example.test", code))!;
  expect(await service.resetPassword("test@example.test", token, "new-password", "new-password")).toBe(true);
  expect(fixture.password).not.toContain("new-password");
  expect(fixture.version).toBeTruthy();
  expect(fixture.row).toBeNull();
  const last = fixture.calls.slice(fixture.calls.lastIndexOf("BEGIN"));
  expect(last[1]).toMatch(/scopecheck_accounts.*FOR UPDATE/);
  expect(last[2]).toMatch(/scopecheck_password_resets.*FOR UPDATE/);
  expect(last[3]).toMatch(/^UPDATE scopecheck_accounts/);
  expect(last[4]).toMatch(/^DELETE FROM scopecheck_password_resets/);
  expect(last[5]).toBe("COMMIT");
});
