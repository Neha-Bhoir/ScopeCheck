import { expect, it, vi } from "vitest";
import { mkdtemp, readdir, readFile, writeFile, unlink, rmdir } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { authenticate, changeAccount, consumeLimit, readAiTrial, reserveAiTrial, releaseAiTrial, currentAccount, decryptKey, encryptKey, issueSession, readSessionToken, validateCredentials } from "./accounts";

it("validates email and password and rejects altered or expired sessions", () => {
  vi.stubEnv("SCOPECHECK_SESSION_SECRET", "test-secret-with-thirty-two-or-more-characters");
  try {
    expect(validateCredentials("  Person@example.com ", "valid-password").email).toBe("person@example.com");
    expect(() => validateCredentials("invalid", "tiny")).toThrow();
    const token = issueSession("demo:123", 0);
    expect(readSessionToken(token, 1)).toBe("demo:123");
    expect(readSessionToken(token + "x", 1)).toBeNull();
    expect(readSessionToken(token, 8 * 86400_000)).toBeNull();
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
