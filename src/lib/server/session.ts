import { cookies } from "next/headers";
import { currentAccount, sessionCookie } from "./accounts";

export async function getAccount() {
  return currentAccount((await cookies()).get(sessionCookie)?.value).catch(() => null);
}

export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const source = new URL(origin);
    const target = new URL(request.url);
    if (source.origin === target.origin) return true;
    const protocol = process.env.NETLIFY === "true" ? "https:" : target.protocol;
    return source.protocol === protocol && source.host === request.headers.get("host");
  } catch { return false; }
}

export function apiJson(body: object, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
