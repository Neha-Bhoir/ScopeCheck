import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { authenticate, canSignSession, changeAccount, clientBucket, consumeLimit, issueSession, sessionCookie, validateCredentials } from "../../../lib/server/accounts";
import { readBoundedJson } from "../../../lib/server/bounded-json";
import { apiJson, getAccount, sameOrigin } from "../../../lib/server/session";

export async function POST(request: Request) {
  if (!sameOrigin(request) || request.headers.get("content-type")?.split(";")[0] !== "application/json") return apiJson({ error: "Invalid request." }, 403);
  try {
    const input = await readBoundedJson(request, 4096) as Record<string, unknown> | null;
    if (input?.action === "demo" && !canSignSession()) return apiJson({ ok: true, localDemo: true });
    if ((input?.action === "login" || input?.action === "signup") && (!canSignSession() || (process.env.NODE_ENV === "production" && !process.env.DATABASE_URL))) {
      return apiJson({ error: "Hosted sign-in is not configured. You can still try the browser demo." }, 503);
    }
    const jar = await cookies();
    if (input?.action === "logout") {
      jar.delete(sessionCookie);
      return apiJson({ ok: true });
    }
    if (input?.action === "settings" || input?.action === "upgrade") {
      const account = await getAccount();
      if (!account || account.demo) return apiJson({ error: "This account’s settings are managed by ScopeCheck." }, 403);
      if (input.action === "upgrade") await changeAccount(account, { plan: "pro" });
      else {
        if ((input.provider !== "gemini" && input.provider !== "openai") || typeof input.key !== "string" || input.key.length > 512 || /\s/.test(input.key)) return apiJson({ error: "Enter a valid provider key." }, 400);
        await changeAccount(account, { provider: input.provider, key: input.key });
      }
      return apiJson({ ok: true });
    }
    let subject: string;
    if (input?.action === "demo") subject = `demo:${randomUUID()}`;
    else if (input?.action === "login" || input?.action === "signup") {
      if (!await consumeLimit(`account:${clientBucket(request)}`, 20)) return apiJson({ error: "Too many attempts. Try again in a few minutes." }, 429);
      try {
        const { email, password } = validateCredentials(input.email, input.password);
        subject = await authenticate(email, password, input.action === "signup");
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        if (/^(Enter a valid email|Use a password|This email cannot be registered|Email or password is incorrect)/.test(message)) return apiJson({ error: message }, 400);
        throw error;
      }
    } else return apiJson({ error: "Unknown account action." }, 400);
    jar.set(sessionCookie, issueSession(subject), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 604800 });
    return apiJson({ ok: true });
  } catch { return apiJson({ error: "Account services are unavailable. Try again later." }, 503); }
}
