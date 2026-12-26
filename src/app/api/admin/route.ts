import { cookies } from "next/headers";
import { apiJson, sameOrigin } from "../../../lib/server/session";
import { clientBucket, consumeLimit } from "../../../lib/server/accounts";
import { readBoundedJson } from "../../../lib/server/bounded-json";
import { ownerId, validIdentity, requestOwnerCode, resetOwner, adminCookie, authorize, enroll, invite } from "../../../lib/server/admin-auth";
import { adminData, reviewRequest } from "../../../lib/server/admin-store";
import { deliver } from "../../../lib/server/admin-mail";

import { ownerLogin } from "../../../lib/server/owner-login";

const fail = (error:string,status=400) => apiJson({error},status);
export async function POST(request:Request) {
  if (!request.headers.get("origin") || !sameOrigin(request) ||
    request.headers.get("content-type")?.split(";")[0] !== "application/json") return fail("Invalid request.",403);
  const input = await readBoundedJson(request,4096).catch(() => null) as Record<string,unknown>|null;
  if (!input || typeof input.action !== "string") return fail("Invalid request.");
  const { action, id, password, code, reference } = input;
  try {
    const jar = await cookies();
    const token = jar.get(adminCookie)?.value;
    if(action==="recover" || action==="change-code" || action==="reset"){
      if(action==="change-code" && !await authorize(token))return fail("Session expired. Sign in again.",401);
      if(!ownerId(id)) return fail("Enter your Admin ID.");
      if(!await consumeLimit("owner:"+action+":"+clientBucket(request),5) ||
         !await consumeLimit("owner:global:"+action,20))return fail("Too many attempts. Try again in 10 minutes.",429);
      if(action!=="reset"){
        const sent=await requestOwnerCode(id.trim());
        if(!sent && action==="change-code")return fail("Use your Admin ID, not your recovery email.");
      }else{
        if(typeof code!=="string" || typeof password!=="string" || !validIdentity(id,password) ||
          !await resetOwner(id,code,password))return fail("Invalid or expired code. Check your ID and password length.");
        jar.delete(adminCookie);
      }
      return apiJson({ok:true});
    }
    if (action === "logout") {
      await authorize(token,true);
      jar.delete(adminCookie);
      return apiJson({ok:true});
    }
    if (action==="login") {
      return await ownerLogin(request,typeof id==="string"?id:"",typeof password==="string"?password:"");
    }
    if (action==="invite" || action==="setup") {
      if (!await consumeLimit("owner:"+action+":"+clientBucket(request),action==="invite"?2:5) ||
          !await consumeLimit("owner:global:"+action,action==="invite"?3:30))
        return fail("Too many attempts. Try again in 10 minutes.",429);
      if (action==="invite") {
        await invite();
        return apiJson({ok:true});
      }
      if (typeof id !== "string" || typeof password !== "string") return fail("Enter your ID and password.");
      if (typeof code !== "string" || !await enroll(code,id,password)) return fail("Invalid or expired setup code.");
      return apiJson({ok:true});
    }
    if (!await authorize(token)) return fail("Sign in to continue.",401);
    if (action === "overview") return apiJson(await adminData());
    if ((action !== "approved" && action !== "declined") || typeof id !== "string" || !/^[a-f0-9-]{36}$/.test(id))
      return fail("Invalid decision.");
    if (action === "approved" && input.confirmed !== true) return fail("Confirm payment first.");
    if (!await consumeLimit("owner:decision",100)) return fail("Too many decisions. Try again later.",429);
    await reviewRequest(id,action,reference);
    await deliver(id).catch(() => undefined);
    return apiJson({ok:true});
  } catch (error) {
    if(error instanceof Error && ["Wait 60 seconds before requesting another code.","Only 3 codes per 24 hours. Try again later."].includes(error.message))return fail(error.message,429);
    if ((error as {code?:string})?.code === "23505") return fail("Payment reference already used.",409);
    if (error instanceof Error && ["Invalid or expired request.","Enter a valid payment reference."].includes(error.message))
      return fail(error.message,409);
    return fail("Admin service unavailable. Please try again.",503);
  }
}
