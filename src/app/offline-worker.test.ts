import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { IDBFactory } from "fake-indexeddb";
import { it, expect, vi } from "vitest";

function worker(){
  const handlers:Record<string,(event:unknown)=>void>={};
  const register=vi.fn();
  const fetch=vi.fn().mockResolvedValue({status:200,ok:true});
  const cache={addAll:vi.fn(),put:vi.fn(),keys:vi.fn(async()=>[])};
  runInNewContext(readFileSync("public/sw.js","utf8"),{
    self:{location:{origin:"https://app.test"},registration:{sync:{register}},
      addEventListener:(key:string,fn:typeof handlers[string])=>handlers[key]=fn},
    URL,fetch,indexedDB:new IDBFactory(), caches:{open:async()=>cache,match:vi.fn(async(path)=>path)},
  });
  async function fire(key:string,event:object){
    let result;
    handlers[key]({...event,waitUntil:(p:Promise<unknown>)=>{result=p;},respondWith:(p:Promise<unknown>)=>{result=p;}});
    return result;
  }
  return {fire,fetch,register,cache};
}
it("prepares only public shell assets and uses the workspace shell for cold offline launches",async()=>{
  const {fire,fetch,cache}=worker();
  fetch.mockResolvedValueOnce(new Response('<script src="/_next/static/a.js"></script><link href="/_next/static/b.css"><a href="/api/account">'));
  await fire("message",{data:{type:"prepare"}});
  expect(cache.addAll).toHaveBeenCalledWith(["/_next/static/a.js","/_next/static/b.css"]);
  fetch.mockRejectedValue(Error());
  const visit=(path:string)=>fire("fetch",{request:{method:"GET",mode:"navigate",url:"https://app.test"+path}});
  expect(await visit("/launch")).toBe("/offline-workspace");
  expect(await visit("/projects/a")).toBe("/offline-workspace");
  expect(await visit("/admin")).toBe("/offline.html");
});
it("sends only the newest queued revision and discards the queue on logout",async()=>{
  const {fire,fetch,register}=worker();
  const queue=(title:string)=>fire("message",{data:{type:"queue",account:"test",revision:4,data:{title}}});
  await queue("first");await queue("latest");
  expect(register).toHaveBeenCalledWith("workspace-save");
  const send=()=>fire("sync",{tag:"workspace-save"});
  fetch.mockRejectedValueOnce(Error("network"));
  await expect(send()).rejects.toThrow();
  await send();await send();
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({account:"test",revision:4,data:{title:"latest"}});
  await queue("secret");
  await fire("message",{data:{type:"forget"}});
  await send();
  expect(fetch).toHaveBeenCalledTimes(2);
});
it("leaves conflicts to the foreground merge instead of forcing an overwrite",async()=>{
  const {fire,fetch}=worker();
  await fire("message",{data:{type:"queue",account:"a",revision:2,data:{}}});
  fetch.mockResolvedValue({ok:false,status:409});
  await fire("sync",{tag:"workspace-save"});
  await fire("sync",{tag:"workspace-save"});
  expect(fetch).toHaveBeenCalledTimes(1);
});
