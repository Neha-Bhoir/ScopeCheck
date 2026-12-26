import { cookies } from "next/headers";
import { clientBucket, consumeLimit } from "./accounts";
import { adminCookie, signInOwner } from "./admin-auth";
import { apiJson, sameOrigin } from "./session";

export async function ownerLogin(request: Request, id: string, password: string, shared = false) {
  if (!request.headers.get("origin") || !sameOrigin(request)) return apiJson({error:"Invalid request."},403);
  if (!await consumeLimit("owner:login:"+clientBucket(request),5) ||
      !await consumeLimit("owner:global:login",30)) {
    return apiJson({error:"Too many attempts. Try again in 10 minutes."},429);
  }
  const token = await signInOwner(id.trim(),password);
  if (!token) return shared
    ? apiJson({error:"Email or password is incorrect."},400)
    : apiJson({error:"Incorrect ID or password."},401);
  (await cookies()).set(adminCookie,token,{
    path:"/", secure:process.env.NODE_ENV==="production", httpOnly:true, sameSite:"strict", maxAge:28800
  });
  return apiJson(shared ? {ok:true,admin:true} : {ok:true});
}
