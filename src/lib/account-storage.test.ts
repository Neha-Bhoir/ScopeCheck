import { expect, it } from "vitest";
import { accountDeletionSignalKey, clearLocalAccountData, notifyAccountDeleted, rememberRecoveryEmail, takeRecoveryEmail } from "./account-storage";

it("clears only the deleted account's projects and notifications", () => {
  const values = new Set(["one:scopecheck:projects", "one:scopecheck:notification-read", "two:scopecheck:projects", "scopecheck:projects"]);
  expect(clearLocalAccountData({ removeItem: (key) => { values.delete(key); } }, "one")).toBe(true);
  expect([...values]).toEqual(["two:scopecheck:projects", "scopecheck:projects"]);
});

it("reports a failed browser cleanup while still attempting the other scoped key", () => {
  const keys: string[] = [];
  expect(clearLocalAccountData({ removeItem: (key) => { keys.push(key); if (keys.length === 1) throw Error("Storage unavailable"); } }, "one")).toBe(false);
  expect(keys).toHaveLength(2);
});

it("signals other tabs with a transient, account-specific storage event", () => {
  const operations: string[] = [];
  notifyAccountDeleted({ setItem: (key, value) => operations.push(key + "=" + value), removeItem: (key) => operations.push(key) }, "fixture");
  expect(operations).toEqual([accountDeletionSignalKey("fixture") + "=1", accountDeletionSignalKey("fixture")]);
});

it("carries the exact recovered account email to sign-in once, including a plus alias", () => {
  const data = new Map<string, string>();
  const storage = { setItem: (key: string, value: string) => { data.set(key, value); }, getItem: (key: string) => data.get(key) ?? null, removeItem: (key: string) => { data.delete(key); } };
  rememberRecoveryEmail(storage, " Person+test@example.com ");
  expect(takeRecoveryEmail(storage)).toBe("person+test@example.com");
  expect(takeRecoveryEmail(storage)).toBeNull();
  expect(data.size).toBe(0);
});

it("does not block password recovery when browser storage is unavailable", () => {
  const fail = () => { throw Error("Storage unavailable"); };
  expect(() => rememberRecoveryEmail({ setItem: fail }, "person@example.com")).not.toThrow();
  expect(takeRecoveryEmail({ getItem: fail, removeItem: fail })).toBeNull();
});
