import { afterEach, expect, it, vi } from "vitest";
import { POST } from "./route";
import { authorize, signInOwner, requestOwnerCode, resetOwner } from "../../../lib/server/admin-auth";
import { consumeLimit } from "../../../lib/server/accounts";
import { reviewRequest, adminData } from "../../../lib/server/admin-store";
const jar = vi.hoisted(()=>({get:vi.fn(),set:vi.fn(),delete:vi.fn()}));
vi.mock("next/headers",()=>({cookies:async()=>jar}));
vi.mock("../../../lib/server/accounts",()=>({clientBucket:()=>"test",consumeLimit:vi.fn()}));
vi.mock("../../../lib/server/admin-mail",()=>({deliver:vi.fn()}));
vi.mock("../../../lib/server/admin-store",()=>({reviewRequest:vi.fn(), adminData:vi.fn()}));
vi.mock("../../../lib/server/admin-auth",()=>({ownerId:()=>true,validIdentity:()=>false,adminCookie:"test",authorize:vi.fn(),signInOwner:vi.fn(),requestOwnerCode:vi.fn(),resetOwner:vi.fn()}));
afterEach(()=>vi.resetAllMocks());
const id="12345678-1234-1234-1234-123456789012";
function post(action:string, fields:Record<string,unknown>={},origin="https://app.test"){
  return POST(new Request("https://app.test/api/admin",{method:"POST",headers:{"content-type":"application/json",origin},body:JSON.stringify({action,...fields})}));
}
it("rejects cross-origin and unsigned actions before reading accounts",async()=>{
  expect((await post("overview",{},"https://other.test")).status).toBe(403);
  expect((await post("overview",{},"")).status).toBe(403);
  expect((await post("overview")).status).toBe(401);
  expect((await post("approved",{id,confirmed:true})).status).toBe(401);
  expect(adminData).not.toHaveBeenCalled();
  expect(reviewRequest).not.toHaveBeenCalled();
});
it("limits login and keeps the session out of the response",async()=>{
  vi.mocked(consumeLimit).mockResolvedValueOnce(false).mockResolvedValue(true);
  expect((await post("login")).status).toBe(429);
  vi.mocked(signInOwner).mockResolvedValue("test-token");
  const response=await post("login",{id:"fixture",password:"synthetic"});
  expect(await response.json()).toEqual({ok:true});
  expect(jar.set.mock.calls[0][2]).toMatchObject({httpOnly:true,sameSite:"strict"});
});
it("requires manual confirmation and handles duplicate payment without exposing details",async()=>{
  vi.mocked(authorize).mockResolvedValue(true);
  vi.mocked(consumeLimit).mockResolvedValue(true);
  expect((await post("approved",{id})).status).toBe(400);
  expect(reviewRequest).not.toHaveBeenCalled();
  vi.mocked(reviewRequest).mockRejectedValue({code:"23505",detail:"private"});
  const response=await post("approved",{id,confirmed:true,reference:"fixture123"});
  expect(response.status).toBe(409);
  expect(await response.text()).not.toContain("private");
});

it("limits owner recovery and ignores supplied delivery addresses",async()=>{
  vi.mocked(consumeLimit).mockResolvedValueOnce(false).mockResolvedValue(true);
  expect((await post("recover",{id})).status).toBe(429);
  expect(requestOwnerCode).not.toHaveBeenCalled();
  expect((await post("recover",{id,email:"other@example.test"})).status).toBe(200);
  expect(requestOwnerCode).toHaveBeenCalledWith(id);
  expect((await post("reset",{id,password:"short",code:"000000"})).status).toBe(400);
  expect(resetOwner).not.toHaveBeenCalled();
});

it("requires an active session for change codes and only confirms a real send",async()=>{
  vi.mocked(consumeLimit).mockResolvedValue(true);
  expect((await post("change-code",{id})).status).toBe(401);
  expect(requestOwnerCode).not.toHaveBeenCalled();
  vi.mocked(authorize).mockResolvedValue(true);
  vi.mocked(requestOwnerCode).mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  expect((await post("change-code",{id})).status).toBe(400);
  expect((await post("change-code",{id:"  "+id+" "})).status).toBe(200);
  expect(requestOwnerCode).toHaveBeenLastCalledWith(id);
});

it("blocks unsigned moderation and retired owner setup actions",async()=>{
  for(const action of ["suspend","restore","uphold","invite","setup"])
    expect((await post(action,{id})).status).toBe(401);
});
