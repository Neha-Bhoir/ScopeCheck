import { createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { hashPassword, validateCredentials, validateEmail } from "./accounts";

export const resetCookie = "scopecheck_password_reset";
export const codeLifetime = 10 * 60_000;
export const authorizationLifetime = 5 * 60_000;
export const resendCooldown = 60_000;
export const resetLimitWindow = 24 * 60 * 60_000;
export const maxCodeAttempts = 3;
export const maxSendAttempts = 3;

export type ResetAccount = { id: string; version: string | null };
export type ResetChallenge = {
  accountId: string;
  accountVersion: string | null;
  codeDigest: string;
  issuedAt: number;
  expiresAt: number;
  attempts: number;
  failureWindowStartedAt: number | null;
  blockedUntil: number | null;
  authorizationDigest: string | null;
  authorizationExpiresAt: number | null;
};

export interface ResetTransaction {
  account: ResetAccount | null;
  challenge: ResetChallenge | null;
  reserveSend(now: number): Promise<boolean>;
  put(challenge: ResetChallenge): Promise<void>;
  clear(): Promise<void>;
  replacePassword(passwordHash: string, version: string): Promise<void>;
}

export interface ResetStore {
  transaction<T>(emailKey: string, email: string, work: (transaction: ResetTransaction) => Promise<T>): Promise<T>;
}

export function normalizeResetEmail(value: unknown) {
  return validateEmail(value);
}

export function resetDigest(secret: string, purpose: string, value: string) {
  return createHmac("sha256", secret).update(purpose).update("\0").update(value).digest("hex");
}

function equalDigest(left: string, right: string) {
  const a = Buffer.from(left, "hex"), b = Buffer.from(right, "hex");
  return a.length === 32 && b.length === 32 && timingSafeEqual(a, b);
}

function matchesAccount(challenge: ResetChallenge | null, account: ResetAccount | null): challenge is ResetChallenge {
  return Boolean(challenge && account && challenge.accountId === account.id && challenge.accountVersion === account.version);
}

function failureState(challenge: ResetChallenge | null, time: number) {
  if (challenge?.blockedUntil && challenge.blockedUntil > time) {
    return { attempts: challenge.attempts, failureWindowStartedAt: challenge.failureWindowStartedAt, blockedUntil: challenge.blockedUntil };
  }
  if (!challenge || challenge.blockedUntil !== null || challenge.failureWindowStartedAt === null
    || time - challenge.failureWindowStartedAt >= resetLimitWindow) {
    return { attempts: 0, failureWindowStartedAt: null, blockedUntil: null };
  }
  return { attempts: challenge.attempts, failureWindowStartedAt: challenge.failureWindowStartedAt, blockedUntil: null };
}

type ResetMail = (email: string, message: { type: "code"; code: string } | { type: "changed" }) => Promise<void>;

export function createPasswordResetService(store: ResetStore, secret: string, sendMail: ResetMail, now = Date.now) {
  const emailKey = (email: string) => resetDigest(secret, "email", email);
  const codeDigest = (key: string, code: string) => resetDigest(secret, "code", key + ":" + code);
  const authDigest = (key: string, token: string) => resetDigest(secret, "authorization", key + ":" + token);

  async function requestCode(email: string) {
    const key = emailKey(email);
    const code = await store.transaction(key, email, async (tx) => {
      if (!tx.account) return null;
      const time = now();
      const prior = tx.challenge;
      const matched = matchesAccount(prior, tx.account) ? prior : null;
      const failures = failureState(matched, time);
      if (failures.blockedUntil || (matched && time - matched.issuedAt < resendCooldown)) return null;
      if (!await tx.reserveSend(time)) return null;
      let generated: string;
      do { generated = String(randomInt(0, 1_000_000)).padStart(6, "0"); }
      while (prior && equalDigest(prior.codeDigest, codeDigest(key, generated)));
      await tx.put({
        accountId: tx.account.id, accountVersion: tx.account.version, codeDigest: codeDigest(key, generated),
        issuedAt: time, expiresAt: time + codeLifetime, ...failures,
        authorizationDigest: null, authorizationExpiresAt: null,
      });
      return generated;
    });
    if (code) {
      try { await sendMail(email, { type: "code", code }); }
      catch { /* Keep the public response identical and allow a later resend. */ }
    }
  }

  async function verifyCode(email: string, code: string): Promise<string | null> {
    if (!/^\d{6}$/.test(code)) return null;
    const key = emailKey(email);
    return store.transaction(key, email, async (tx) => {
      const challenge = tx.challenge;
      const time = now();
      if (!matchesAccount(challenge, tx.account) || challenge.expiresAt <= time || challenge.authorizationDigest) return null;
      const failures = failureState(challenge, time);
      if (failures.blockedUntil || failures.attempts >= maxCodeAttempts) return null;
      if (!equalDigest(challenge.codeDigest, codeDigest(key, code))) {
        const attempts = failures.attempts + 1;
        await tx.put({ ...challenge, attempts, failureWindowStartedAt: failures.failureWindowStartedAt ?? time,
          blockedUntil: attempts >= maxCodeAttempts ? time + resetLimitWindow : null });
        return null;
      }
      const authorization = randomBytes(32).toString("base64url");
      await tx.put({ ...challenge, authorizationDigest: authDigest(key, authorization), authorizationExpiresAt: time + authorizationLifetime });
      return authorization;
    });
  }

  async function resetPassword(email: string, authorization: string, password: string, confirmation: string): Promise<boolean> {
    validateCredentials(email, password);
    if (password !== confirmation) throw Error("New passwords do not match.");
    if (!/^[A-Za-z0-9_-]{43}$/.test(authorization)) return false;
    const key = emailKey(email);
    const completed = await store.transaction(key, email, async (tx) => {
      const challenge = tx.challenge;
      if (!matchesAccount(challenge, tx.account) || !challenge.authorizationDigest || !challenge.authorizationExpiresAt
        || challenge.authorizationExpiresAt <= now() || !equalDigest(challenge.authorizationDigest, authDigest(key, authorization))) return false;
      await tx.replacePassword(await hashPassword(password), randomUUID());
      await tx.clear();
      return true;
    });
    if (completed) {
      try { await sendMail(email, { type: "changed" }); } catch { /* Password reset has already committed. */ }
    }
    return completed;
  }
  return { requestCode, verifyCode, resetPassword };
}
