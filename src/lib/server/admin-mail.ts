import { eventMessage, type Outcome } from "../admin";
import { store, expireRequests } from "./admin-store";
import { transactionalConfig, sendTransactionalMail } from "./password-reset-mail";

const owner = "nbhoir565@gmail.com";
const site = "https://scopecheckapp.netlify.app";
export async function sendOwnerSetup(code:string) {
  const config = transactionalConfig();
  if (!config) throw Error("Email unavailable.");
  await sendTransactionalMail(config,owner,"Set up ScopeCheck administration",
    "Only if you requested setup, enter this private setup code at " + site + "/admin within 15 minutes. Never share it.\n\n" + code);
}

export async function deliver(id?:string) {
  const db = await store();
  const now = Date.now();
  // Lease jobs so parallel workers cannot send the same notice together.
  const jobs = await db`WITH batch AS (
    SELECT id FROM sc_requests WHERE account IS NOT NULL AND next_try<=${now}
      AND (${id ?? null}::text IS NULL OR id=${id ?? null})
      AND ((state='pending' AND expires>${now} AND owner_mail='queued') OR user_mail='queued')
    ORDER BY next_try,expires LIMIT 5 FOR UPDATE SKIP LOCKED
  )
  UPDATE sc_requests r SET attempts=attempts+1,next_try=${now+120000}
  FROM batch, scopecheck_accounts a WHERE r.id=batch.id AND a.id=r.account
  RETURNING r.id,r.state,r.decided,r.attempts,a.email`;
  await Promise.all(jobs.map(async job => {
    const pending = job.state === "pending";
    let result = "sent";
    try {
      const config = transactionalConfig();
      if (!config) throw Error();
      if (pending) await sendTransactionalMail(config,owner,"New Pro upgrade request",
        "A customer requested Pro (₹99 for 30 days). Open Requests and search for this ID. Verify payment before approval.\nRequest ID: " + job.id + "\n" + site + "/admin");
      else {
        const message = eventMessage(job.state as Outcome, Number(job.decided));
        await sendTransactionalMail(config,job.email,"ScopeCheck · " + message.title,
          message.description + "\nRequest ID: " + job.id + "\n" + site + "/settings");
      }
    } catch { result = job.attempts >= 4 ? "failed" : "queued"; }
    const next = Date.now() + 60000 * 3 ** job.attempts;
    await db`UPDATE sc_requests SET owner_mail=CASE WHEN state='pending' THEN ${result} ELSE owner_mail END,
      user_mail=CASE WHEN state<>'pending' THEN ${result} ELSE user_mail END,next_try=${next}
      WHERE id=${job.id} AND state=${job.state} AND attempts=${job.attempts}`;
  }));
}

export async function runQueue() {
  await expireRequests();
  await deliver();
}

export async function sendOwnerCode(code:string) {
  const config=transactionalConfig();
  if(!config) throw Error("Email unavailable.");
  await sendTransactionalMail(config,owner,"ScopeCheck admin password reset",
    "Your admin password code is " + code + ". It expires in 10 minutes. Only enter it on " + site + "/admin. Never share this code.");
}
