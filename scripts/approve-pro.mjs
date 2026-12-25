import postgres from "postgres";
import { approve } from "../src/lib/subscription.ts";

// Run only from a trusted administrator terminal after matching the payment.
const [email, reference, confirmation] = process.argv.slice(2);
const by = process.env.SCOPECHECK_ADMIN_NAME;
if (!process.env.DATABASE_URL || !by || !email || !reference || confirmation !== "--verified-inr-99")
  throw Error("Set DATABASE_URL and SCOPECHECK_ADMIN_NAME. Supply email, request ID and --verified-inr-99.");
const sql = postgres(process.env.DATABASE_URL, { max: 1 });
try {
  await sql.begin(async db => {
    const [row] = await db`SELECT id,data FROM scopecheck_accounts WHERE email=${email.trim().toLowerCase()} FOR UPDATE`;
    if (!row) throw Error("Account not found.");
    const account = typeof row.data === "string" ? JSON.parse(row.data) : row.data;
    account.subscription = approve(account.subscription ?? {}, reference, by, Date.now());
    await db`UPDATE scopecheck_accounts SET data=${sql.json(account)}::jsonb WHERE id=${row.id}`;
  });
  console.log("Pro activated for 30 days.");
} catch {
  console.error("Approval failed. Check the database connection, registered email and pending request ID.");
  process.exitCode = 1;
} finally { await sql.end(); }
