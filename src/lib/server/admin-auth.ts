import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { store, digest } from "./admin-store";
import { sendOwnerSetup } from "./admin-mail";

const minute = 60_000;
const random = () => randomBytes(32).toString("hex");
export const adminCookie = process.env.NODE_ENV === "production" ? "__Host-sc_owner" : "sc_owner";
export function validIdentity(id:unknown,password:unknown) {
  return typeof id === "string" && /^[a-zA-Z0-9_-]{8,48}$/.test(id) &&
    typeof password === "string" && password.trim().length >= 16 && password.length <= 128;
}
function derive(id:string,password:string,salt:string) {
  return new Promise<Buffer>((resolve,reject) => scrypt(JSON.stringify([id,password]),salt,64,
    { N:131072, r:8, p:1, maxmem:192*1024*1024 },(error,key) => error ? reject(error) : resolve(key)));
}
export async function invite() {
  const db = await store();
  const code = random();
  const now = Date.now();
  const created = await db`INSERT INTO sc_owner(singleton,setup,expires) VALUES(true,${digest(code)},${now+15*minute})
    ON CONFLICT(singleton) DO UPDATE SET setup=excluded.setup,expires=excluded.expires
    WHERE sc_owner.credential IS NULL AND sc_owner.expires<=${now} RETURNING singleton`;
  if (!created.length) return;
  try { await sendOwnerSetup(code); }
  catch (error) {
    await db`DELETE FROM sc_owner WHERE setup=${digest(code)} AND credential IS NULL`;
    throw error;
  }
}

export async function enroll(code:string,id:string,password:string) {
  if (!validIdentity(id,password) || !/^[0-9a-f]{64}$/.test(code)) return false;
  const db = await store();
  const [pending] = await db`SELECT singleton FROM sc_owner WHERE setup=${digest(code)} AND credential IS NULL AND expires>${Date.now()}`;
  if (!pending) return false;
  const salt = random();
  const credential = salt + ":" + (await derive(id,password,salt)).toString("hex");
  const result = await db`UPDATE sc_owner SET credential=${credential},setup=NULL,expires=NULL
    WHERE setup=${digest(code)} AND credential IS NULL AND expires>${Date.now()} RETURNING singleton`;
  return result.length === 1;
}

export async function signInOwner(id:string,password:string) {
  if (!validIdentity(id,password)) return null;
  const db = await store();
  const [row] = await db`SELECT credential FROM sc_owner WHERE credential IS NOT NULL`;
  if (!row) return null;
  const [salt,hash] = row.credential.split(":");
  const key = await derive(id,password,salt);
  if (!timingSafeEqual(key,Buffer.from(hash,"hex"))) return null;
  const token = random();
  const now = Date.now();
  await db`DELETE FROM sc_sessions WHERE expires<=${now}`;
  const issued = await db`INSERT INTO sc_sessions(token,expires,deadline)
    SELECT ${digest(token)},${now+20*minute},${now+8*60*minute} FROM sc_owner WHERE credential=${row.credential} RETURNING token`;
  return issued.length ? token : null;
}

export async function authorize(token:string|undefined,logout=false) {
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return false;
  const db = await store();
  if (logout) {
    await db`DELETE FROM sc_sessions WHERE token=${digest(token)}`;
    return false;
  }
  const now = Date.now();
  const rows = await db`UPDATE sc_sessions SET expires=least(deadline,${now+20*minute})
    WHERE token=${digest(token)} AND expires>${now} AND deadline>${now} RETURNING token`;
  return rows.length === 1;
}
