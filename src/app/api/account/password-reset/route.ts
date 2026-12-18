import { cookies } from "next/headers";
import { clientBucket, consumeLimit, sessionCookie, validateCredentials } from "../../../../lib/server/accounts";
import { JsonTooLarge, readBoundedJson } from "../../../../lib/server/bounded-json";
import { apiJson, sameOrigin } from "../../../../lib/server/session";
import { authorizationLifetime, createPasswordResetService, normalizeResetEmail, resetCookie, resetDigest } from "../../../../lib/server/password-reset";
import { mailTimeout, passwordResetConfig, sendPasswordResetMail } from "../../../../lib/server/password-reset-mail";
import { postgresResetStore } from "../../../../lib/server/password-reset-store";

export const runtime = "nodejs";
const cookiePath = "/api/account/password-reset";
const acknowledgement = { ok: true, message: "If this email is eligible, a reset code will arrive shortly." };
const invalidCode = { error: "Invalid or expired code. Recovery pauses for 24 hours after three incorrect codes." };

function resetCookieOptions(maxAge: number) {
  return { path: cookiePath, httpOnly: true, sameSite: "strict" as const, secure: process.env.NODE_ENV === "production", maxAge };
}

async function requestDelay(started: number) {
  // Allow approximately the same response time for eligible and unknown emails.
  const remaining = mailTimeout + 500 - (Date.now() - started);
  if (remaining > 0) await new Promise<void>((resolve) => setTimeout(resolve, remaining));
}

export async function POST(request: Request) {
  if (!sameOrigin(request) || request.headers.get("content-type")?.split(";")[0] !== "application/json") return apiJson({ error: "Invalid request." }, 403);
  const config = passwordResetConfig();
  if (!config) return apiJson({ error: "Email password recovery is currently unavailable." }, 503);
  const started = Date.now();
  let input: Record<string, unknown>;
  let email: string;
  try {
    const body = await readBoundedJson(request, 4096);
    if (!body || typeof body !== "object" || Array.isArray(body)) throw Error("Invalid request.");
    input = body as Record<string, unknown>;
    email = normalizeResetEmail(input.email);
    const fields = input.action === "request" ? ["action", "email"] : input.action === "verify" ? ["action", "email", "code"]
      : input.action === "reset" ? ["action", "email", "password", "confirmation"] : [];
    if (!fields.length || Object.keys(input).some((key) => !fields.includes(key))) throw Error("Invalid request.");
  } catch (error) {
    if (error instanceof JsonTooLarge) return apiJson({ error: "Request too large." }, 413);
    return apiJson({ error: "Enter a valid email and request." }, 400);
  }
  const service = createPasswordResetService(postgresResetStore, config.secret, (recipient, message) => sendPasswordResetMail(config, recipient, message));
  const emailKey = resetDigest(config.secret, "email", email);
  try {
    if (input.action === "request") {
      const allowed = await consumeLimit(`password-reset:request:ip:${clientBucket(request)}`, 12)
        && await consumeLimit(`password-reset:request:email:${emailKey}`, 6)
        && await consumeLimit("password-reset:request:shared", 30)
        && await consumeLimit("password-reset:request:daily", 40, started, 86_400_000);
      if (allowed) await service.requestCode(email);
      const jar = await cookies();
      jar.set(resetCookie, "", resetCookieOptions(0));
      await requestDelay(started);
      return apiJson(acknowledgement, 202);
    }
    const operation = input.action === "verify" ? "verify" : "reset";
    if (!await consumeLimit(`password-reset:${operation}:ip:${clientBucket(request)}`, 30)
      || !await consumeLimit(`password-reset:${operation}:email:${emailKey}`, 15)
      || !await consumeLimit(`password-reset:${operation}:shared`, 120)) {
      return apiJson({ error: "Too many attempts. Try again later." }, 429);
    }
    const jar = await cookies();
    if (operation === "verify") {
      const token = typeof input.code === "string" ? await service.verifyCode(email, input.code) : null;
      if (!token) return apiJson(invalidCode, 400);
      jar.set(resetCookie, token, resetCookieOptions(authorizationLifetime / 1000));
      return apiJson({ ok: true });
    }
    let password: string;
    try {
      password = validateCredentials(email, input.password).password;
      if (password !== input.confirmation) return apiJson({ error: "New passwords do not match." }, 400);
    } catch { return apiJson({ error: "Use a password between 8 and 128 characters." }, 400); }
    const authorization = jar.get(resetCookie)?.value ?? "";
    if (!await service.resetPassword(email, authorization, password, password)) return apiJson({ error: "Reset authorization expired. Start again." }, 400);
    jar.set(resetCookie, "", resetCookieOptions(0));
    jar.delete(sessionCookie);
    return apiJson({ ok: true });
  } catch {
    if (input.action === "request") await requestDelay(started);
    return apiJson({ error: "Password recovery is temporarily unavailable. Try again later." }, 503);
  }
}
