import { matchesOwnerEmail } from "../../../lib/server/admin-auth";
import { ownerLogin } from "../../../lib/server/owner-login";
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { appeal } from "../../../lib/server/moderation";
import { deliverAccess } from "../../../lib/server/admin-mail";
import { Suspended, authenticate, updateSubscription, canSignSession, changeAccountPassword, clientBucket, consumeLimit, currentAccount, deleteAccount, issueSession, sessionCookie, updateAccountProfile, validateCredentials } from "../../../lib/server/accounts";
import { readBoundedJson } from "../../../lib/server/bounded-json";
import { apiJson, sameOrigin } from "../../../lib/server/session";
import { validateProfile } from "../../../lib/account-profile";
import { readSessionToken, sessionSeconds } from "../../../lib/server/accounts";

export async function POST(request: Request) {
  if (!sameOrigin(request) || request.headers.get("content-type")?.split(";")[0] !== "application/json") return apiJson({ error: "Invalid request." }, 403);
  try {
    const input = await readBoundedJson(request, 4096) as Record<string, unknown> | null;
    if(input?.action==="review"){
      if(!request.headers.get("origin"))return apiJson({error:"Invalid request."},403);
      if(!await consumeLimit("appeal:"+clientBucket(request),5))return apiJson({error:"Try again in 10 minutes."},429);
      if(!await appeal(input))return apiJson({error:"Check your registered email and message, or sign in again."},400);
      await deliverAccess().catch(()=>undefined);
      return apiJson({ok:true});
    }
    if (input?.action === "upgrade") return apiJson({ error: "Pro requires a verified purchase." }, 403);
    if (input?.action === "demo" && !canSignSession()) return apiJson({ ok: true, localDemo: true });
    if ((input?.action === "login" || input?.action === "signup") && (!canSignSession() || (process.env.NODE_ENV === "production" && !process.env.DATABASE_URL))) {
      return apiJson({ error: "Hosted sign-in is not configured. You can still try the browser demo." }, 503);
    }
    if (input?.action === "settings") return apiJson({ error: "AI credentials are managed by ScopeCheck." }, 410);
    const jar = await cookies();
    const installed = request.headers.get("x-scopecheck-app") === "standalone";
    function setSession(subject: string) {
      jar.set(sessionCookie, issueSession(subject, Date.now(), installed), {
        httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
        path: "/", maxAge: sessionSeconds(subject, installed),
      });
    }
    if (input?.action === "resume") {
      const token = jar.get(sessionCookie)?.value;
      const account = await currentAccount(token);
      if (installed && account && !account.demo && token) {
        const subject = readSessionToken(token);
        if (subject) setSession(subject);
      }
      return apiJson({ signedIn: Boolean(account) });
    }
    if (input?.action === "start-trial" || input?.action === "request-pro") {
      const account = await currentAccount(jar.get(sessionCookie)?.value);
      if (!account || account.demo || Object.keys(input).length !== 1) return apiJson({ error: "Sign in with a registered account." }, 403);
      if (!await consumeLimit("subscription:" + account.id, 10)) return apiJson({ error: "Try again later." }, 429);
      try {
        return apiJson({ status: await updateSubscription(account, input.action) });
      } catch (error) {
        if (error instanceof Error && ["Trial unavailable.", "Pro is already active."].includes(error.message))
          return apiJson({ error: error.message }, 409);
        throw error;
      }
    }
    if (input?.action === "logout") {
      jar.delete(sessionCookie);
      return apiJson({ ok: true });
    }
    if (input?.action === "profile" || input?.action === "delete-account" || input?.action === "change-password") {
      const account = await currentAccount(jar.get(sessionCookie)?.value);
      if (!account) return apiJson({ error: "Sign in to manage your account." }, 401);
      if (account.demo) return apiJson({ error: "Demo account settings are read-only." }, 403);
      if (input.action === "profile") {
        if (Object.keys(input).some((key) => !["action", "profile"].includes(key))) return apiJson({ error: "Invalid profile request." }, 400);
        let profile;
        try { profile = validateProfile(input.profile); }
        catch (error) { return apiJson({ error: error instanceof Error ? error.message : "Enter valid profile details." }, 400); }
        if (!await consumeLimit(`profile:${account.id}`, 20)) return apiJson({ error: "Too many updates. Try again in a few minutes." }, 429);
        return apiJson({ ok: true, profile: await updateAccountProfile(account, profile) });
      }
      if (input.action === "change-password") {
        if (Object.keys(input).some((key) => !["action", "currentPassword", "newPassword", "confirmation"].includes(key))
          || typeof input.currentPassword !== "string" || typeof input.newPassword !== "string" || typeof input.confirmation !== "string") {
          return apiJson({ error: "Enter your current and new passwords." }, 400);
        }
        if (!await consumeLimit(`change-password:${account.id}`, 5)) return apiJson({ error: "Too many attempts. Try again in a few minutes." }, 429);
        try {
          const subject = await changeAccountPassword(account, input.currentPassword, input.newPassword, input.confirmation);
          setSession(subject);
          return apiJson({ ok: true });
        } catch (error) {
          const message = error instanceof Error ? error.message : "";
          if (/^(Use a password|Current password is incorrect|New passwords do not match|Choose a different new password)/.test(message)) return apiJson({ error: message }, 400);
          throw error;
        }
      }
      if (input.confirmation !== "DELETE" || Object.keys(input).some((key) => !["action", "confirmation", "password"].includes(key))) {
        return apiJson({ error: "Confirm permanent account deletion." }, 400);
      }
      let password;
      try { password = validateCredentials(account.email, input.password).password; }
      catch { return apiJson({ error: "Enter your current password." }, 400); }
      if (!await consumeLimit(`delete-account:${account.id}`, 5)) return apiJson({ error: "Too many attempts. Try again in a few minutes." }, 429);
      try { await deleteAccount(account, password); }
      catch (error) {
        if (error instanceof Error && error.message === "Current password is incorrect.") return apiJson({ error: error.message }, 400);
        throw error;
      }
      jar.delete(sessionCookie);
      return apiJson({ ok: true });
    }
    let subject: string;
    if (input?.action === "demo") subject = `demo:${randomUUID()}`;
    else if (input?.action === "login" || input?.action === "signup") {
      if (!await consumeLimit(`account:${clientBucket(request)}`, 20)) return apiJson({ error: "Too many attempts. Try again in a few minutes." }, 429);
      try {
        const { email, password } = validateCredentials(input.email, input.password);
        const profile = input.action === "signup" ? validateProfile({ firstName: input.firstName, lastName: input.lastName }) : undefined;
        subject = await authenticate(email, password, input.action === "signup", profile);
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        if(error instanceof Suspended)return apiJson({code:"SUSPENDED",ticket:error.ticket,state:error.state,error:error.message},403);
        // Only failed customer logins can fall through to the separate owner session.
        if (input.action === "login" && message === "Email or password is incorrect." && request.headers.get("origin")) {
          const { email, password } = validateCredentials(input.email, input.password);
          if (await matchesOwnerEmail(email)) return await ownerLogin(request, email, password, true);
        }
        if (message.startsWith("This email cannot be registered")) {
          return apiJson({ error: "This email is already registered. Sign in with your existing password.", code: "ACCOUNT_EXISTS" }, 409);
        }
        if (/^(Enter a valid (?:email|first name|last name)|Use a password|Email or password is incorrect)/.test(message)) return apiJson({ error: message }, 400);
        throw error;
      }
    } else return apiJson({ error: "Unknown account action." }, 400);
    setSession(subject);
    return apiJson({ ok: true });
  } catch { return apiJson({ error: "Account services are unavailable. Try again later." }, 503); }
}
