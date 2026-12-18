import { expect, it, vi } from "vitest";
import { createPasswordResetService, codeLifetime, authorizationLifetime, resendCooldown, resetLimitWindow, type ResetAccount, type ResetChallenge, type ResetTransaction, type ResetStore } from "./password-reset";

const email = "registered@example.test";
const secret = "synthetic-reset-secret-at-least-32-characters";

function fixture() {
  let time = 1_000_000;
  let account: ResetAccount | null = { id: "account-fixture", version: null };
  let challenge: ResetChallenge | null = null;
  let serial = Promise.resolve();
  let sends: number[] = [];
  const writes: string[] = [];
  const codes: string[] = [];
  const send = vi.fn(async (_email: string, message: { type: "code"; code: string } | { type: "changed" }) => {
    if (message.type === "code") codes.push(message.code);
  });
  const store: ResetStore = {
    async transaction<T>(_key: string, recipient: string, work: (transaction: ResetTransaction) => Promise<T>): Promise<T> {
      const task = serial.then(() => work({
        account: recipient === email ? account : null,
        challenge: recipient === email ? challenge : null,
        async reserveSend(now) { if (sends.length >= 3 && sends.at(-1)! > now - resetLimitWindow) return false; sends = sends.filter(hit => hit > now - resetLimitWindow); sends.push(now); return true; },
        async put(value) { challenge = value; },
        async clear() { challenge = null; },
        async replacePassword(hash, version) { writes.push(hash); account = { id: "account-fixture", version }; },
      }));
      serial = task.then(() => {}, () => {});
      return task;
    },
  };
  const service = createPasswordResetService(store, secret, send, () => time);
  return { service, send, codes, writes, current: () => challenge, advance: (ms: number) => { time += ms; }, changeVersion: () => { account = { id: "account-fixture", version: "changed" }; } };
}

it("issues six-digit codes, stores only digests and consumes verification and reset once", async () => {
  const f = fixture();
  await f.service.requestCode(email);
  const code = f.codes[0];
  expect(code).toMatch(/^\d{6}$/);
  expect(f.current()?.codeDigest).toMatch(/^[a-f0-9]{64}$/);
  expect(JSON.stringify(f.current())).not.toContain(`"code":"${code}"`);
  const results = await Promise.all([f.service.verifyCode(email, code), f.service.verifyCode(email, code)]);
  const token = results.find(Boolean)!;
  expect(results.filter(Boolean)).toHaveLength(1);
  expect(token).toHaveLength(43);
  expect(f.current()?.authorizationDigest).not.toBe(token);
  const resetResults = await Promise.all([f.service.resetPassword(email, token, "new-password", "new-password"), f.service.resetPassword(email, token, "new-password", "new-password")]);
  expect(resetResults.filter(Boolean)).toHaveLength(1);
  expect(f.writes).toHaveLength(1);
  expect(f.writes[0]).not.toContain("new-password");
  expect(f.current()).toBeNull();
  expect(f.send).toHaveBeenLastCalledWith(email, { type: "changed" });
});

it("rejects wrong, expired, exhausted and replayed codes and expired reset authorizations", async () => {
  const f = fixture();
  await f.service.requestCode(email);
  const wrong = f.codes[0] === "000000" ? "000001" : "000000";
  for (let i = 0; i < 3; i++) expect(await f.service.verifyCode(email, wrong)).toBeNull();
  expect(await f.service.verifyCode(email, f.codes[0])).toBeNull();
  f.advance(resetLimitWindow);
  await f.service.requestCode(email);
  f.advance(codeLifetime);
  expect(await f.service.verifyCode(email, f.codes[1])).toBeNull();
  await f.service.requestCode(email);
  const token = (await f.service.verifyCode(email, f.codes[2]))!;
  await expect(f.service.resetPassword(email, token, "new-password", "different-password")).rejects.toThrow(/match/);
  f.advance(authorizationLifetime);
  expect(await f.service.resetPassword(email, token, "new-password", "new-password")).toBe(false);
  expect(f.writes).toEqual([]);
});

it("enforces resend cooldown even concurrently and invalidates old codes and changed account sessions", async () => {
  const f = fixture();
  await Promise.all([f.service.requestCode(email), f.service.requestCode(email)]);
  expect(f.codes).toHaveLength(1);
  f.advance(resendCooldown - 1);
  await f.service.requestCode(email);
  expect(f.codes).toHaveLength(1);
  f.advance(1);
  await f.service.requestCode(email);
  expect(f.codes).toHaveLength(2);
  expect(await f.service.verifyCode(email, f.codes[0])).toBeNull();
  f.changeVersion();
  expect(await f.service.verifyCode(email, f.codes[1])).toBeNull();
  await f.service.requestCode(email);
  const token = (await f.service.verifyCode(email, f.codes[2]))!;
  f.advance(resetLimitWindow);
  await f.service.requestCode(email);
  expect(await f.service.resetPassword(email, token, "new-password", "new-password")).toBe(false);
});

it("does not send to unknown accounts, exposes no provider failure, and does not roll back a completed reset", async () => {
  const f = fixture();
  await f.service.requestCode("unknown@example.test");
  expect(f.send).not.toHaveBeenCalled();
  expect(await f.service.verifyCode("unknown@example.test", "123456")).toBeNull();
  f.send.mockRejectedValueOnce(Error("private provider failure"));
  await expect(f.service.requestCode(email)).resolves.toBeUndefined();
  f.advance(resendCooldown);
  await f.service.requestCode(email);
  const token = (await f.service.verifyCode(email, f.codes[0]))!;
  f.send.mockRejectedValueOnce(Error("private delivery failure"));
  expect(await f.service.resetPassword(email, token, "new-password", "new-password")).toBe(true);
  expect(f.writes).toHaveLength(1);
});

it("blocks after three sends for 24 hours and preserves failed attempts across resends", async () => {
  const f = fixture();
  await f.service.requestCode(email);
  const wrong = (code: string) => code === "000000" ? "000001" : "000000";
  await f.service.verifyCode(email, wrong(f.codes[0]));
  await f.service.verifyCode(email, wrong(f.codes[0]));
  f.advance(resendCooldown);
  await f.service.requestCode(email);
  await f.service.verifyCode(email, wrong(f.codes[1]));
  expect(await f.service.verifyCode(email, f.codes[1])).toBeNull();
  f.advance(resetLimitWindow - 1);
  await f.service.requestCode(email);
  expect(f.codes).toHaveLength(2);
  f.advance(1);
  await f.service.requestCode(email);
  for (let i = 0; i < 2; i++) {
    f.advance(resendCooldown);
    await f.service.requestCode(email);
  }
  expect(f.codes).toHaveLength(5);
  f.advance(resetLimitWindow - 1);
  await f.service.requestCode(email);
  expect(f.codes).toHaveLength(5);
  f.advance(1);
  await f.service.requestCode(email);
  expect(f.codes).toHaveLength(6);
});
