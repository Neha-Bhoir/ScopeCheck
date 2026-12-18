import { expect, it } from "vitest";
import { accountDeletionSignalKey, clearLocalAccountData, notifyAccountDeleted } from "./account-storage";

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
