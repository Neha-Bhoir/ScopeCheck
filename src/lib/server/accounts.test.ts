import { expect, it, vi } from "vitest";
import { mkdtemp, readdir, readFile, writeFile, unlink, rmdir } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { updateSubscription, authenticate, changeAccount, changeAccountPassword, consumeLimit, readAiTrial, reserveAiTrial, releaseAiTrial, currentAccount, decryptKey, encryptKey, issueSession, readSessionToken, validateCredentials, updateAccountProfile, deleteAccount } from "./accounts";
import { validateProfile } from "../account-profile";

it("validates email and password and rejects altered or expired sessions", () => {
  vi.stubEnv("SCOPECHECK_SESSION_SECRET", "test-secret-with-thirty-two-or-more-characters");
  try {
    expect(validateCredentials("  Person@example.com ", "valid-password").email).toBe("person@example.com");
    expect(() => validateCredentials("invalid", "tiny")).toThrow();
    const token = issueSession("demo:123", 0);
    expect(readSessionToken(token, 1)).toBe("demo:123");
    expect(readSessionToken(token + "x", 1)).toBeNull();
    expect(readSessionToken(token, 8 * 86400_000)).toBeNull();
    const appToken = issueSession("account:test", 0, true);
    expect(readSessionToken(appToken, 90 * 86400_000 - 1)).toBe("account:test");
    expect(readSessionToken(appToken, 90 * 86400_000)).toBeNull();
    expect(readSessionToken(issueSession("demo:test", 0, true), 8 * 86400_000)).toBeNull();
    expect(readSessionToken(issueSession("account:test", 0), 8 * 86400_000)).toBeNull();
    const encrypted = encryptKey("fixture-secret");
    expect(encrypted).not.toContain("fixture-secret");
    expect(decryptKey(encrypted)).toBe("fixture-secret");
    expect(() => decryptKey(encrypted.slice(0, -4))).toThrow();
  } finally { vi.unstubAllEnvs(); }
});

it("enforces fifteen requests in a rolling ten-minute window", async () => {
  vi.stubEnv("DATABASE_URL", "");
  try {
    for (let index = 0; index < 15; index++) expect(await consumeLimit("rate-fixture", 15, 10 + index)).toBe(true);
    expect(await consumeLimit("rate-fixture", 15, 40)).toBe(false);
    expect(await consumeLimit("rate-fixture", 15, 600_010)).toBe(true);
    expect(await consumeLimit("rate-fixture", 15, 600_010)).toBe(false);
  } finally { vi.unstubAllEnvs(); }
});

it("keeps signups and logins Free even with a legacy simulated plan or saved key", async () => {
  const directory = await mkdtemp(join(tmpdir(), "scopecheck-auth-test-"));
  vi.stubEnv("SCOPECHECK_DEV_STORE", directory);
  vi.stubEnv("DATABASE_URL", "");
  const email = "pro-fixture@example.com";
  try {
    const subject = await authenticate(email, "fixture-password", true);
    await expect(authenticate(email, "wrong-password", false)).rejects.toThrow(/incorrect/);
    expect(await authenticate(email, "fixture-password", false)).toBe(subject);
    const token = issueSession(subject);
    const account = await currentAccount(token);
    expect(account?.plan).toBe("free");
    await changeAccount(account!, { provider: "openai", key: "fixture-provider-key" });
    expect(await currentAccount(token)).toMatchObject({ plan: "free", provider: "openai", encryptedKey: expect.any(String) });
    const [file] = await readdir(directory);
    const stored = await readFile(join(directory, file), "utf8");
    expect(stored).not.toContain("fixture-password");
    expect(stored).not.toContain("fixture-provider-key");
    await writeFile(join(directory, file), JSON.stringify({ ...JSON.parse(stored), plan: "pro" }));
    expect(await currentAccount(token)).toMatchObject({ plan: "free", demo: false });
    const login = await authenticate(email, "fixture-password", false);
    expect(await currentAccount(issueSession(login))).toMatchObject({ plan: "free", demo: false });
    const demo = await currentAccount(issueSession("demo:fixture"));
    expect(demo).toMatchObject({ plan: "pro", demo: true });
    await expect(updateSubscription(demo!, "start-trial")).rejects.toThrow(/Demo/);
    await updateSubscription(account!, "start-trial");
    expect(await currentAccount(issueSession(login))).toMatchObject({ plan:"pro", status:{kind:"trial"} });
    await expect(updateSubscription(account!, "start-trial")).rejects.toThrow(/unavailable/);
    await expect(changeAccount(demo!, { key: "attempt" })).rejects.toThrow(/managed/);
  } finally {
    vi.unstubAllEnvs();
    for (const file of await readdir(directory)) await unlink(join(directory, file));
    await rmdir(directory);
  }
});

it("reserves at most five lifetime credits per account even when requests start together", async () => {
  vi.stubEnv("DATABASE_URL", "");
  try {
    const results = await Promise.all(Array.from({ length: 8 }, () => reserveAiTrial("trial-fixture")));
    expect(results.filter(Boolean)).toHaveLength(5);
    expect(await readAiTrial("trial-fixture")).toBe(0);
    expect(await readAiTrial("other-fixture")).toBe(5);
    await releaseAiTrial("trial-fixture");
    expect(await reserveAiTrial("trial-fixture")).toBe(true);
    expect(await reserveAiTrial("trial-fixture")).toBe(false);
  } finally { vi.unstubAllEnvs(); }
});

it("stores safe profile fields, supports legacy sessions, and invalidates old sessions after deletion and re-registration", async () => {
  const directory = await mkdtemp(join(tmpdir(), "scopecheck-profile-test-"));
  vi.stubEnv("SCOPECHECK_DEV_STORE", directory);
  vi.stubEnv("DATABASE_URL", "");
  const email = "profile-fixture@example.test";
  const profile = validateProfile({ firstName: "Neha", lastName: "Bhoir", about: "Project lead" });
  try {
    const token = issueSession(await authenticate(email, "fixture-password", true, profile));
    const account = (await currentAccount(token))!;
    expect(account.profile).toEqual(profile);
    const oldSubject = "account:" + Buffer.from(email).toString("base64url");
    expect(await currentAccount(issueSession(oldSubject))).toBeNull();
    const updated = await updateAccountProfile(account, { ...profile, firstName: "New name" });
    expect(updated.firstName).toBe("New name");
    expect((await currentAccount(token))!.profile).toEqual(updated);
    const [file] = await readdir(directory);
    const stored = JSON.parse(await readFile(join(directory, file), "utf8"));
    expect(stored.password).not.toContain("fixture-password");
    delete stored.sessionBound;
    await writeFile(join(directory, file), JSON.stringify(stored));
    const legacyToken = issueSession(oldSubject);
    expect(await currentAccount(legacyToken)).toMatchObject({ id: account.id });
    await reserveAiTrial(account.id);
    await expect(deleteAccount(account, "wrong-password")).rejects.toThrow(/incorrect/);
    expect(await currentAccount(token)).not.toBeNull();
    await deleteAccount(account, "fixture-password");
    expect(await currentAccount(token)).toBeNull();
    expect(await currentAccount(legacyToken)).toBeNull();
    expect(await readAiTrial(account.id)).toBe(5);
    const newToken = issueSession(await authenticate(email, "fixture-password", true, profile));
    expect((await currentAccount(newToken))!.id).not.toBe(account.id);
    expect(await currentAccount(token)).toBeNull();
    expect(await currentAccount(legacyToken)).toBeNull();
    await expect(updateAccountProfile(account, profile)).rejects.toThrow(/Sign in again/);
    await expect(deleteAccount(account, "fixture-password")).rejects.toThrow(/Sign in again/);
  } finally {
    vi.unstubAllEnvs();
    for (const file of await readdir(directory)) await unlink(join(directory, file));
    await rmdir(directory);
  }
});

it("requires current credentials and rotates sessions when changing a password", async () => {
  const directory = await mkdtemp(join(tmpdir(), "scopecheck-password-test-"));
  vi.stubEnv("SCOPECHECK_DEV_STORE", directory);
  vi.stubEnv("DATABASE_URL", "");
  const email = "password-fixture@example.test";
  try {
    const subject = await authenticate(email, "old-password", true, validateProfile({ firstName: "Test", lastName: "User" }));
    const oldToken = issueSession(subject);
    const account = (await currentAccount(oldToken))!;
    await expect(changeAccountPassword(account, "wrong-password", "new-password", "new-password")).rejects.toThrow(/incorrect/);
    await expect(changeAccountPassword(account, "old-password", "new-password", "different-password")).rejects.toThrow(/match/);
    await expect(changeAccountPassword(account, "old-password", "old-password", "old-password")).rejects.toThrow(/different/);
    await expect(changeAccountPassword(account, "old-password", "tiny", "tiny")).rejects.toThrow(/between/);
    const renewed = await changeAccountPassword(account, "old-password", "new-password", "new-password");
    expect(renewed).not.toBe(subject);
    expect(await currentAccount(oldToken)).toBeNull();
    expect(await currentAccount(issueSession(renewed))).toMatchObject({ id: account.id, profile: account.profile });
    await expect(authenticate(email, "old-password", false)).rejects.toThrow(/incorrect/);
    expect(await authenticate(email, "new-password", false)).toBe(renewed);
    await expect(updateAccountProfile(account, validateProfile({ firstName: "Stale", lastName: "User" }))).rejects.toThrow(/Sign in again/);
    await expect(deleteAccount(account, "new-password")).rejects.toThrow(/Sign in again/);
    const [file] = await readdir(directory);
    expect(await readFile(join(directory, file), "utf8")).not.toContain("new-password");
  } finally {
    vi.unstubAllEnvs();
    for (const file of await readdir(directory)) await unlink(join(directory, file));
    await rmdir(directory);
  }
});
