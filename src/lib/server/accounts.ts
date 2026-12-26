import type { Suspension } from "../admin";
import { beginTrial, requestPro, statusAt, type PlanStatus, type Subscription } from "../subscription";
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { promisify } from "node:util";
import { join } from "node:path";
import postgres from "postgres";
import { freeAiLimit } from "../access";
import { validateProfile, type AccountProfile } from "../account-profile";

const derive = promisify(scrypt);
export function sessionSeconds(subject: string, installed: boolean) {
  return (installed && subject.startsWith("account:") ? 90 : 7) * 86400;
}
const devGlobal = globalThis as typeof globalThis & { scopecheckDevSecret?: string };
export const sessionCookie = "scopecheck_session";
export type Account = { status?: PlanStatus; id: string; email: string; plan: "free" | "pro"; demo: boolean; profile?: AccountProfile; provider?: "gemini" | "openai"; encryptedKey?: string; sessionVersion?: string };
type StoredAccount = Account & { suspension?:Suspension; subscription?: Subscription; password: string; sessionBound?: true };
let sql: ReturnType<typeof postgres> | undefined;
let ready: Promise<unknown> | undefined;

export function canSignSession() {
  return process.env.NODE_ENV !== "production" || (process.env.SCOPECHECK_SESSION_SECRET?.length ?? 0) >= 32;
}

function secret() {
  const value = process.env.SCOPECHECK_SESSION_SECRET;
  if (value && value.length >= 32) return value;
  if (process.env.NODE_ENV !== "production") return devGlobal.scopecheckDevSecret ??= randomBytes(32).toString("hex");
  throw Error("Account service is not configured.");
}

async function database() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    if (process.env.NODE_ENV === "production") throw Error("Account storage is not configured.");
    return undefined;
  }
  sql ??= postgres(url, { max: 3, idle_timeout: 10, connect_timeout: 5 });
  ready ??= sql`CREATE TABLE IF NOT EXISTS scopecheck_accounts (id text PRIMARY KEY, email text UNIQUE NOT NULL, data jsonb NOT NULL);
    CREATE TABLE IF NOT EXISTS scopecheck_rate_limits (bucket text PRIMARY KEY, hits bigint[] NOT NULL);
    CREATE TABLE IF NOT EXISTS scopecheck_ai_trials (account_id text PRIMARY KEY, used integer NOT NULL CHECK (used >= 0))`.simple().catch((error) => { ready = undefined; throw error; });
  await ready;
  return sql;
}

export { database as accountDatabase };

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = (await derive(password, salt, 64) as Buffer).toString("hex");
  return `${salt}:${hash}`;
}

function devPath(email: string) {
  return join(devDirectory(), createHash("sha256").update(email).digest("hex") + ".json");
}

function devDirectory() { return process.env.SCOPECHECK_DEV_STORE || join(process.cwd(), ".scopecheck-dev"); }

async function find(email: string): Promise<StoredAccount | undefined> {
  const db = await database();
  if (db) {
    const [row] = await db<{ data: StoredAccount | string }[]>`SELECT data FROM scopecheck_accounts WHERE email=${email}`;
    if (!row) return undefined;
    // Older writes could store a JSON string inside the JSONB column.
    const account: StoredAccount = typeof row.data === "string" ? JSON.parse(row.data) : row.data;
    if (!account?.id || account.email !== email || typeof account.password !== "string") {
      throw Error("Invalid stored account.");
    }
    return account;
  }
  try { return JSON.parse(await readFile(devPath(email), "utf8")); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
}

async function save(account: StoredAccount, create = false, previous?: StoredAccount) {
  const db = await database();
  if (db) {
    const data = db.json(account);
    if (create) await db`INSERT INTO scopecheck_accounts (id,email,data) VALUES (${account.id},${account.email},${data}::jsonb)`;
    else {
      const rows = await db`UPDATE scopecheck_accounts SET data=${data}::jsonb WHERE id=${account.id}
        AND (CASE WHEN jsonb_typeof(data) = 'string' THEN (data #>> '{}')::jsonb ELSE data END) = ${db.json(previous ?? account)}::jsonb
        RETURNING id`;
      if (!rows.length) throw Error("Account changed. Sign in again or retry.");
    }
    return;
  }
  await mkdir(devDirectory(), { recursive: true });
  const path = devPath(account.email);
  if (create) await writeFile(path, JSON.stringify(account), { flag: "wx", mode: 0o600 });
  else {
    const temporary = `${path}.${randomUUID()}`;
    await writeFile(temporary, JSON.stringify(account), { mode: 0o600 });
    await rename(temporary, path);
  }
}

export function validateEmail(email: unknown) {
  if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || email.length > 254) throw Error("Enter a valid email address.");
  return email.trim().toLowerCase();
}

export function validateCredentials(email: unknown, password: unknown) {
  const normalizedEmail = validateEmail(email);
  if (typeof password !== "string" || password.length < 8 || password.length > 128) throw Error("Use a password between 8 and 128 characters.");
  return { email: normalizedEmail, password };
}

function encodeEmail(email: string) { return Buffer.from(email).toString("base64url"); }

function accountSubject(account: StoredAccount) {
  return `account:${encodeEmail(account.email)}:${account.id}${account.sessionVersion ? ":" + account.sessionVersion : ""}`;
}

async function passwordMatches(account: StoredAccount | undefined, password: string) {
  const [salt, hash] = account?.password.split(":") ?? ["0".repeat(32), "0".repeat(128)];
  const supplied = await derive(password, salt, 64) as Buffer;
  const expected = Buffer.from(hash ?? "", "hex");
  return Boolean(account && expected.length === supplied.length && timingSafeEqual(supplied, expected));
}

export class Suspended extends Error {
  constructor(public ticket:string,public state:"pending"|"closed"|"available"){ super("Account suspended."); }
}

export async function authenticate(email: string, password: string, create: boolean, profile?: AccountProfile) {
  let account = await find(email);
  if (create) {
    if (account || email === "demo@scopecheck.app") throw Error("This email cannot be registered. Try signing in.");
    account = { id: randomUUID(), email, plan: "free", demo: false, password: await hashPassword(password), sessionBound: true, ...(profile ? { profile: validateProfile(profile) } : {}) };
    try { await save(account, true); }
    catch (error) { if (["23505", "EEXIST"].includes((error as NodeJS.ErrnoException).code ?? "")) throw Error("This email cannot be registered. Try signing in."); throw error; }
  } else {
    if (!await passwordMatches(account, password)) throw Error("Email or password is incorrect.");
  }
  if (!account) throw Error("Email or password is incorrect.");
  if (account.suspension) {
    const state=account.suspension.upheld?"closed":account.suspension.review?"pending":"available";
    const ticket=state==="available"?issueSession(["review",account.id,account.sessionVersion,Date.now()+600000].join(":")):"";
    throw new Suspended(ticket,state);
  }
  return accountSubject(account);
}

export function issueSession(subject: string, now = Date.now(), installed = false) {
  const expires = now + sessionSeconds(subject, installed) * 1000;
  const payload = Buffer.from(JSON.stringify({ sub: subject, expires })).toString("base64url");
  return `${payload}.${createHmac("sha256", secret()).update(payload).digest("base64url")}`;
}

export function readSessionToken(token: string, now = Date.now()): string | null {
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined || token.length > 2000) return null;
  try {
    const expected = createHmac("sha256", secret()).update(payload).digest();
    const supplied = Buffer.from(signature, "base64url");
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected) || supplied.toString("base64url") !== signature) return null;
    const { sub, expires } = JSON.parse(Buffer.from(payload, "base64url").toString());
    return typeof sub === "string" && typeof expires === "number" && expires > now ? sub : null;
  } catch { return null; }
}

export async function currentAccount(token?: string): Promise<Account | null> {
  const subject = token && readSessionToken(token);
  if (!subject) return null;
  if (subject.startsWith("demo:")) return { id: subject, email: "demo@scopecheck.app", plan: "pro", demo: true };
  if (!subject.startsWith("account:")) return null;
  const [encodedEmail, accountId, version, extra] = subject.slice(8).split(":");
  if (extra !== undefined || !encodedEmail) return null;
  const email = Buffer.from(encodedEmail, "base64url").toString();
  const account = await find(email);
  if (!account || account.suspension || (accountId ? accountId !== account.id : account.sessionBound === true) || version !== account.sessionVersion) return null;
  // Legacy plan values came from simulated upgrades and cannot establish payment.
  const { id, provider, encryptedKey } = account;
  let profile: AccountProfile | undefined;
  if (account.profile) {
    try { profile = validateProfile(account.profile); } catch { /* Legacy accounts can complete their profile. */ }
  }
  const status = statusAt(account.subscription);
  return { id, email, status, plan: status.kind === "paid" || status.kind === "trial" ? "pro" : "free", demo: false, provider, encryptedKey, profile, sessionVersion: account.sessionVersion };
}

const accountWrites = new Map<string, Promise<void>>();

async function withAccountWrite<T>(email: string, work: () => Promise<T>): Promise<T> {
  const previous = accountWrites.get(email);
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  accountWrites.set(email, pending);
  try { await previous; return await work(); }
  finally {
    release();
    if (accountWrites.get(email) === pending) accountWrites.delete(email);
  }
}

async function ownedAccount(account: Account): Promise<StoredAccount> {
  if (account.demo) throw Error("Demo accounts cannot change personal settings.");
  const stored = await find(account.email);
  if (!stored || stored.id !== account.id || stored.sessionVersion !== account.sessionVersion) throw Error("Sign in again to update your account.");
  return stored;
}

export async function updateAccountProfile(account: Account, profile: AccountProfile) {
  const validated = validateProfile(profile);
  return withAccountWrite(account.email, async () => {
    const stored = await ownedAccount(account);
    await save({ ...stored, profile: validated }, false, stored);
    return validated;
  });
}

export async function changeAccountPassword(account: Account, currentPassword: string, newPassword: string, confirmation: string) {
  validateCredentials(account.email, currentPassword);
  validateCredentials(account.email, newPassword);
  if (newPassword !== confirmation) throw Error("New passwords do not match.");
  if (newPassword === currentPassword) throw Error("Choose a different new password.");
  return withAccountWrite(account.email, async () => {
    const stored = await ownedAccount(account);
    if (!await passwordMatches(stored, currentPassword)) throw Error("Current password is incorrect.");
    const updated: StoredAccount = { ...stored, password: await hashPassword(newPassword), sessionBound: true, sessionVersion: randomUUID() };
    await save(updated, false, stored);
    return accountSubject(updated);
  });
}

export async function deleteAccount(account: Account, password: string) {
  return withAccountWrite(account.email, async () => {
    const stored = await ownedAccount(account);
    if (!await passwordMatches(stored, password)) throw Error("Current password is incorrect.");
    const db = await database();
    if (db) {
      await db.begin(async (transaction) => {
        const rows = await transaction`DELETE FROM scopecheck_accounts WHERE id=${stored.id} AND email=${stored.email}
          AND (CASE WHEN jsonb_typeof(data) = 'string' THEN (data #>> '{}')::jsonb ELSE data END)->>'password' = ${stored.password} RETURNING id`;
        if (!rows.length) throw Error("Sign in again to update your account.");
        await transaction`DELETE FROM scopecheck_ai_trials WHERE account_id=${stored.id}`;
        await transaction`DELETE FROM scopecheck_rate_limits WHERE bucket IN (${`profile:${stored.id}`}, ${`delete-account:${stored.id}`}, ${`change-password:${stored.id}`})`;
      });
    } else {
      await unlink(devPath(stored.email));
      localTrials.delete(stored.id);
      localRate.delete(`profile:${stored.id}`);
      localRate.delete(`delete-account:${stored.id}`);
      localRate.delete(`change-password:${stored.id}`);
    }
  });
}

function encryptionKey() { return createHmac("sha256", secret()).update("scopecheck-provider-key").digest(); }

export function encryptKey(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const data = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((part) => part.toString("base64url")).join(".");
}

export function decryptKey(value: string) {
  const [iv, tag, data] = value.split(".").map((part) => Buffer.from(part, "base64url"));
  const cipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
  cipher.setAuthTag(tag);
  return Buffer.concat([cipher.update(data), cipher.final()]).toString("utf8");
}

export async function changeAccount(account: Account, change: { provider?: "gemini" | "openai"; key?: string }) {
  if (account.demo) throw Error("Demo account settings are managed by ScopeCheck.");
  await withAccountWrite(account.email, async () => {
    const stored = await ownedAccount(account);
    const previous = { ...stored };
    stored.plan = "free";
    if (change.key !== undefined) {
      if (change.key.length > 512 || /\s/.test(change.key)) throw Error("Enter a valid API key.");
      stored.provider = change.key ? change.provider : undefined;
      stored.encryptedKey = change.key ? encryptKey(change.key) : undefined;
    }
    await save(stored, false, previous);
  });
}

const localTrials = new Map<string, number>();

export async function readAiTrial(id: string) {
  const db = await database();
  const used = db
    ? (await db<{ used: number }[]>`SELECT used FROM scopecheck_ai_trials WHERE account_id = ${id}`)[0]?.used
    : localTrials.get(id);
  return Math.max(0, freeAiLimit - (used ?? 0));
}

export async function reserveAiTrial(id: string) {
  const db = await database();
  if (db) {
    const rows = await db`INSERT INTO scopecheck_ai_trials (account_id, used)
      SELECT id, 1 FROM scopecheck_accounts WHERE id = ${id} FOR KEY SHARE
      ON CONFLICT (account_id) DO UPDATE SET used = scopecheck_ai_trials.used + 1
      WHERE scopecheck_ai_trials.used < ${freeAiLimit} RETURNING used`;
    return rows.length > 0;
  }
  const used = localTrials.get(id) ?? 0;
  if (used >= freeAiLimit) return false;
  localTrials.set(id, used + 1);
  return true;
}

export async function releaseAiTrial(id: string) {
  const db = await database();
  if (db) await db`UPDATE scopecheck_ai_trials SET used = GREATEST(0, used - 1) WHERE account_id = ${id}`;
  else localTrials.set(id, Math.max(0, (localTrials.get(id) ?? 0) - 1));
}

const localRate = new Map<string, { hits: number[]; windowMs: number }>();

export async function consumeLimit(bucket: string, limit: number, now = Date.now(), windowMs = 600_000) {
  const db = await database();
  const cutoff = now - windowMs;
  if (db) {
    const rows = await db`INSERT INTO scopecheck_rate_limits (bucket,hits) VALUES (${bucket},ARRAY[${now}::bigint])
      ON CONFLICT (bucket) DO UPDATE SET hits = array_append(ARRAY(SELECT hit FROM unnest(scopecheck_rate_limits.hits) AS hit WHERE hit > ${cutoff}::bigint), ${now}::bigint)
      WHERE cardinality(ARRAY(SELECT hit FROM unnest(scopecheck_rate_limits.hits) AS hit WHERE hit > ${cutoff}::bigint)) < ${limit}
      RETURNING bucket`;
    return rows.length > 0;
  }
  for (const [key, entry] of localRate) if (entry.hits.at(-1)! <= now - entry.windowMs) localRate.delete(key);
  const hits = (localRate.get(bucket)?.hits ?? []).filter((hit) => hit > cutoff);
  if (hits.length >= limit) return false;
  localRate.set(bucket, { hits: [...hits, now], windowMs });
  return true;
}

export function clientBucket(request: Request) {
  const client = process.env.NETLIFY === "true" ? request.headers.get("x-nf-client-connection-ip") : null;
  return client ? createHash("sha256").update(client).digest("hex") : "shared";
}

export function updateSubscription(account: Account, action: "start-trial" | "request-pro") {
  if (action === "request-pro" && process.env.DATABASE_URL) {
    return import("./admin-store").then(async ({ openRequest }) => {
      const status = await openRequest(account);
      await import("./admin-mail").then(({ deliver }) => deliver(status.reference)).catch(() => undefined);
      return status;
    });
  }
  return withAccountWrite(account.email, async () => {
    const stored = await ownedAccount(account);
    const now = Date.now();
    const current = stored.subscription ?? {};
    const subscription = action === "start-trial" ? beginTrial(current, now) : requestPro(current, randomUUID(), now);
    if (subscription !== current) await save({ ...stored, subscription }, false, stored);
    return statusAt(subscription, now);
  });
}
