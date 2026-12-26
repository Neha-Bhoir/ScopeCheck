import {it,expect,vi,beforeEach} from "vitest";
import {POST} from "./route";
import {getAccount} from "../../../lib/server/session";
import {syncWorkspace} from "../../../lib/server/workspace";
vi.mock("../../../lib/server/session",async original=>({...await original<typeof import("../../../lib/server/session")>(),getAccount:vi.fn()}));
vi.mock("../../../lib/server/workspace",()=>({syncWorkspace:vi.fn()}));
const account={id:"user",email:"fixture@example.test",plan:"free",demo:false} as const;
const send=(body:unknown,origin="https://test.example")=>POST(new Request("https://test.example/api/workspace",{method:"POST",headers:{origin,"content-type":"application/json"},body:JSON.stringify(body)}));
beforeEach(()=>{vi.resetAllMocks();vi.mocked(getAccount).mockResolvedValue(account);});
it("rejects stale accounts, demo, foreign origins, invalid data and unauthenticated requests",async()=>{
  expect((await send({account:"user"},"https://other.example")).status).toBe(403);
  expect((await send({account:"other"})).status).toBe(403);
  expect((await send({account:"user",revision:0,data:{projects:[{}]}})).status).toBe(400);
  vi.mocked(getAccount).mockResolvedValueOnce({...account,demo:true}).mockResolvedValueOnce(null);
  expect((await send({account:"user"})).status).toBe(403);
  expect((await send({account:"user"})).status).toBe(401);
  expect(syncWorkspace).not.toHaveBeenCalled();
});
