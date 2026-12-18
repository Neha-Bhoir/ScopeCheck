import { accountDatabase } from "./accounts";
import type { ResetAccount, ResetChallenge, ResetStore, ResetTransaction } from "./password-reset";
import { maxSendAttempts, resetLimitWindow } from "./password-reset";

type ResetRow = Omit<ResetChallenge, "issuedAt" | "expiresAt" | "authorizationExpiresAt" | "failureWindowStartedAt" | "blockedUntil"> & {
  issuedAt: string | number;
  expiresAt: string | number;
  authorizationExpiresAt: string | number | null;
  failureWindowStartedAt: string | number | null;
  blockedUntil: string | number | null;
};

let schemaReady: Promise<unknown> | undefined;

export const postgresResetStore: ResetStore = {
  async transaction<T>(emailKey: string, email: string, work: (transaction: ResetTransaction) => Promise<T>): Promise<T> {
    const db = await accountDatabase();
    if (!db) throw Error("Password recovery storage is unavailable.");
    schemaReady ??= db`CREATE TABLE IF NOT EXISTS scopecheck_password_resets (
      email_key text PRIMARY KEY, account_id text NOT NULL REFERENCES scopecheck_accounts(id) ON DELETE CASCADE,
      account_version text, code_digest text NOT NULL, issued_at bigint NOT NULL, expires_at bigint NOT NULL,
      attempts integer NOT NULL, authorization_digest text, authorization_expires_at bigint,
      failure_window_started_at bigint, blocked_until bigint
    );
    ALTER TABLE scopecheck_password_resets ADD COLUMN IF NOT EXISTS failure_window_started_at bigint;
    ALTER TABLE scopecheck_password_resets ADD COLUMN IF NOT EXISTS blocked_until bigint;
    UPDATE scopecheck_password_resets SET failure_window_started_at=issued_at,
      blocked_until=CASE WHEN attempts >= 3 THEN issued_at + 86400000 ELSE NULL END
      WHERE attempts > 0 AND failure_window_started_at IS NULL
    `.simple().catch((error) => { schemaReady = undefined; throw error; });
    await schemaReady;
    return await db.begin(async (sql) => {
      // Lock the account first, consistently with account deletion. This
      // serializes requests for the same account across server instances.
      const [account] = await sql<ResetAccount[]>`SELECT id,
        (CASE WHEN jsonb_typeof(data) = 'string' THEN (data #>> '{}')::jsonb ELSE data END)->>'sessionVersion' AS version
        FROM scopecheck_accounts WHERE email=${email} AND email <> 'demo@scopecheck.app' FOR UPDATE`;
      const [row] = await sql<ResetRow[]>`SELECT account_id AS "accountId", account_version AS "accountVersion",
        code_digest AS "codeDigest", issued_at AS "issuedAt", expires_at AS "expiresAt", attempts,
        authorization_digest AS "authorizationDigest", authorization_expires_at AS "authorizationExpiresAt",
        failure_window_started_at AS "failureWindowStartedAt", blocked_until AS "blockedUntil"
        FROM scopecheck_password_resets WHERE email_key=${emailKey} FOR UPDATE`;
      const challenge = row ? {
        ...row, issuedAt: Number(row.issuedAt), expiresAt: Number(row.expiresAt),
        authorizationExpiresAt: row.authorizationExpiresAt === null ? null : Number(row.authorizationExpiresAt),
        failureWindowStartedAt: row.failureWindowStartedAt === null ? null : Number(row.failureWindowStartedAt),
        blockedUntil: row.blockedUntil === null ? null : Number(row.blockedUntil),
      } : null;
      return work({
        account: account ?? null,
        challenge,
        async reserveSend(now) {
          const bucket = `password-reset:sent:email:${emailKey}`;
          const cutoff = now - resetLimitWindow;
          const rows = await sql`INSERT INTO scopecheck_rate_limits (bucket,hits) VALUES (${bucket},ARRAY[${now}::bigint])
            ON CONFLICT (bucket) DO UPDATE SET hits = array_append(ARRAY(SELECT hit FROM unnest(scopecheck_rate_limits.hits) AS hit WHERE hit > ${cutoff}::bigint), ${now}::bigint)
            WHERE cardinality(ARRAY(SELECT hit FROM unnest(scopecheck_rate_limits.hits) AS hit WHERE hit > ${cutoff}::bigint)) < ${maxSendAttempts}
            AND (cardinality(scopecheck_rate_limits.hits) < ${maxSendAttempts}
              OR scopecheck_rate_limits.hits[cardinality(scopecheck_rate_limits.hits)] <= ${cutoff}::bigint)
            RETURNING bucket`;
          return rows.length > 0;
        },
        async put(value) {
          await sql`INSERT INTO scopecheck_password_resets
            (email_key,account_id,account_version,code_digest,issued_at,expires_at,attempts,authorization_digest,authorization_expires_at,failure_window_started_at,blocked_until)
            VALUES (${emailKey},${value.accountId},${value.accountVersion},${value.codeDigest},${value.issuedAt},${value.expiresAt},
              ${value.attempts},${value.authorizationDigest},${value.authorizationExpiresAt},${value.failureWindowStartedAt},${value.blockedUntil})
            ON CONFLICT (email_key) DO UPDATE SET account_id=EXCLUDED.account_id,account_version=EXCLUDED.account_version,
              code_digest=EXCLUDED.code_digest,issued_at=EXCLUDED.issued_at,expires_at=EXCLUDED.expires_at,attempts=EXCLUDED.attempts,
              authorization_digest=EXCLUDED.authorization_digest,authorization_expires_at=EXCLUDED.authorization_expires_at,
              failure_window_started_at=EXCLUDED.failure_window_started_at,blocked_until=EXCLUDED.blocked_until`;
        },
        async clear() {
          await sql`DELETE FROM scopecheck_password_resets WHERE email_key=${emailKey}`;
        },
        async replacePassword(passwordHash, version) {
          if (!account) throw Error("Account unavailable.");
          const patch = sql.json({ password: passwordHash, sessionVersion: version, sessionBound: true });
          const rows = await sql`UPDATE scopecheck_accounts SET data =
            (CASE WHEN jsonb_typeof(data) = 'string' THEN (data #>> '{}')::jsonb ELSE data END) || ${patch}::jsonb
            WHERE id=${account.id} RETURNING id`;
          if (!rows.length) throw Error("Account unavailable.");
        },
      });
    }) as T;
  },
};
