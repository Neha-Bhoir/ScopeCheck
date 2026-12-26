import { createHash, randomUUID } from "node:crypto";
import { accountDatabase, type Account } from "./accounts";
import { customer, decide, paymentKey, type Decision, type PlanEvent, type RequestRow } from "../admin";
import { requestPro, statusAt, type Subscription } from "../subscription";

export const digest = (value:string) => createHash("sha256").update(value).digest("hex");
let ready: Promise<unknown> | undefined;
export async function store() {
  const db = await accountDatabase();
  if (!db) throw Error("PostgreSQL required.");
  ready ??= db.begin(async sql => {
    await sql`SELECT pg_advisory_xact_lock(71238910)`;
    await sql`CREATE TABLE IF NOT EXISTS sc_owner (
      singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton), credential text, setup text, expires bigint
    );
    ALTER TABLE sc_owner ADD COLUMN IF NOT EXISTS identity_hash text;
    CREATE TABLE IF NOT EXISTS sc_sessions (token text PRIMARY KEY, expires bigint NOT NULL, deadline bigint NOT NULL);
    CREATE TABLE IF NOT EXISTS sc_requests (
      id text PRIMARY KEY, account text REFERENCES scopecheck_accounts(id) ON DELETE SET NULL,
      expires bigint NOT NULL, state text NOT NULL DEFAULT 'pending', decided bigint, payment text UNIQUE,
      owner_mail text NOT NULL DEFAULT 'queued', user_mail text, attempts integer NOT NULL DEFAULT 0,
      next_try bigint NOT NULL DEFAULT 0
    );
    CREATE UNIQUE INDEX IF NOT EXISTS sc_open ON sc_requests(account) WHERE state='pending';
    CREATE INDEX IF NOT EXISTS sc_account ON sc_requests(account,expires);
    CREATE TABLE IF NOT EXISTS sc_access_mail (
      id text PRIMARY KEY, account text NOT NULL REFERENCES scopecheck_accounts(id) ON DELETE CASCADE,
      event text NOT NULL, attempts integer NOT NULL DEFAULT 0, next_try bigint NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS sc_migrations (name text PRIMARY KEY)`.simple();
    const first = await sql`INSERT INTO sc_migrations VALUES ('requests-v1') ON CONFLICT DO NOTHING RETURNING name`;
    if (first.length) {
      await sql`INSERT INTO sc_requests(id,account,expires)
        SELECT req->>'id', id, (req->>'expires')::bigint FROM (
          SELECT id,(CASE WHEN jsonb_typeof(data)='string' THEN (data #>> '{}')::jsonb ELSE data END)->'subscription'->'request' AS req
          FROM scopecheck_accounts
        ) legacy WHERE req->>'id' IS NOT NULL AND (req->>'expires')::bigint > ${Date.now()}
        ON CONFLICT DO NOTHING`;
    }
  }).catch(error => {ready = undefined; throw error;});
  await ready;
  return db;
}

export async function expireRequests() {
  const db = await store();
  await db`UPDATE sc_requests SET state='expired',decided=expires,user_mail='queued',attempts=0,next_try=0,
    owner_mail=CASE WHEN owner_mail='queued' THEN 'skipped' ELSE owner_mail END
    WHERE state='pending' AND account IS NOT NULL AND expires<=${Date.now()}`;
}

export async function openRequest(account:Account) {
  const db = await store();
  return db.begin(async sql => {
    const [row] = await sql`SELECT data FROM scopecheck_accounts WHERE id=${account.id} FOR UPDATE`;
    const data = typeof row?.data === "string" ? JSON.parse(row.data) : row?.data;
    if (!data || data.email !== account.email || data.sessionVersion !== account.sessionVersion || account.demo) throw Error("Invalid account.");
    const now = Date.now();
    const sub = requestPro(data.subscription ?? {}, randomUUID(), now);
    const status = statusAt(sub,now);
    if (status.kind !== "pending") throw Error("Request unavailable.");
    await sql`UPDATE sc_requests SET state='expired',decided=expires,user_mail='queued',attempts=0,next_try=0,
      owner_mail=CASE WHEN owner_mail='queued' THEN 'skipped' ELSE owner_mail END
      WHERE account=${account.id} AND state='pending' AND expires<=${now}`;
    await sql`INSERT INTO sc_requests(id,account,expires) VALUES (${status.reference},${account.id},${status.end}) ON CONFLICT(id) DO NOTHING`;
    await sql`UPDATE scopecheck_accounts SET data=${sql.json({...data,subscription:sub})}::jsonb WHERE id=${account.id}`;
    return status;
  });
}

export async function reviewRequest(id:string, decision:Decision, reference:unknown) {
  const db = await store();
  const payment = decision === "approved" ? digest(paymentKey(reference)) : null;
  return db.begin(async sql => {
    const [row] = await sql`SELECT a.id,a.data FROM scopecheck_accounts a JOIN sc_requests r ON a.id=r.account
      WHERE r.id=${id} FOR UPDATE OF a`;
    if (!row) throw Error("Invalid or expired request.");
    const data = typeof row.data === "string" ? JSON.parse(row.data) : row.data;
    const now = Date.now();
    if(data.suspension && decision==="approved")throw Error("Restore access before approving Pro.");
    const subscription = decide(data.subscription ?? {},id,decision,now);
    const changed = await sql`UPDATE sc_requests SET state=${decision},decided=${now},payment=${payment},
      user_mail='queued',attempts=0,next_try=0,owner_mail=CASE WHEN owner_mail='queued' THEN 'skipped' ELSE owner_mail END
      WHERE id=${id} AND state='pending' AND expires>${now} AND account=${row.id} RETURNING id`;
    if (!changed.length) throw Error("Invalid or expired request.");
    await sql`UPDATE scopecheck_accounts SET data=${sql.json({...data,subscription})}::jsonb WHERE id=${row.id}`;
  });
}

export async function adminData() {
  const db = await store();
  await expireRequests();
  const now = Date.now();
  const rows = await db`SELECT id,email,doc->'subscription' AS subscription,doc->'profile' AS profile,doc->'suspension' AS suspension FROM
    (SELECT id,email,CASE WHEN jsonb_typeof(data)='string' THEN (data #>> '{}')::jsonb ELSE data END AS doc FROM scopecheck_accounts) records ORDER BY email`;
  const users = rows.map(row => customer({id:row.id,email:row.email,subscription:row.subscription as Subscription,profile:row.profile,suspension:row.suspension},now));
  const requests = await db<RequestRow[]>`SELECT id,account AS "user",expires::float8 AS expires,state,decided::float8 AS at,
    owner_mail AS "ownerMail",user_mail AS "customerMail" FROM sc_requests WHERE account IS NOT NULL OR state<>'pending' ORDER BY expires DESC`;
  return { users, requests, asOf:now };
}

export async function planEvents(accountId:string):Promise<PlanEvent[]> {
  const db = await store();
  return db<PlanEvent[]>`SELECT id,CASE WHEN state='pending' THEN 'expired' ELSE state END AS outcome,
    coalesce(decided,expires)::float8 AS at FROM sc_requests WHERE account=${accountId}
    AND (state<>'pending' OR expires<=${Date.now()}) ORDER BY expires DESC LIMIT 20`;
}
