import {it,expect,vi} from "vitest";
import {offlineAccount,offlineRoute,devicePass,rememberOffline,readOffline,forgetOffline,queueOffline} from "./offline-workspace";
import {STORAGE_KEY} from "./storage";
import {preserveBase} from "./sync-client";
import {day} from "./subscription";

it("restores only the active owner, queues unsaved work and revokes local entry on logout",()=>{
  const memory=new Map<string,string>();
  const postMessage=vi.fn();
  vi.stubGlobal("navigator",{serviceWorker:{controller:{postMessage}}});
  vi.stubGlobal("localStorage",{getItem:(k:string)=>memory.get(k)??null,setItem:memory.set.bind(memory),removeItem:memory.delete.bind(memory)});
  try{
    const data={version:1,samplesLoaded:true,projects:[]};
    const raw=JSON.stringify({...data,cloud:{revision:5,hashes:{}}});
    memory.set("a:"+STORAGE_KEY,raw);
    expect(readOffline()).toBeNull();
    rememberOffline({id:"a",demo:false,plan:"free"});
    expect(readOffline()?.id).toBe("a");
    const pending=preserveBase(raw,JSON.stringify(data));
    queueOffline("b",pending);
    queueOffline("a",raw);
    expect(postMessage).not.toHaveBeenCalled();
    queueOffline("a",pending);
    expect(postMessage).toHaveBeenCalledWith({type:"queue",account:"a",revision:5,data:{samplesLoaded:true,projects:[]}});
    forgetOffline();
    expect(readOffline()).toBeNull();
    expect(postMessage).toHaveBeenLastCalledWith({type:"forget",account:undefined});
  }finally{vi.unstubAllGlobals();}
});

it("allows only a recent registered workspace and bounds offline Pro access",()=>{
  const owner={id:"a",demo:false,plan:"pro" as const,status:{kind:"trial" as const,end:100,eligible:false},email:"private@example.test"};
  const pass=devicePass(owner,10);
  expect(pass).not.toContain(owner.email);
  expect(offlineAccount(pass,50)).toMatchObject({id:"a",plan:"pro"});
  expect(offlineAccount(pass,101)?.plan).toBe("free");
  expect(offlineAccount(pass,day+10)).toBeNull();
  expect(offlineAccount(null)).toBeNull();
  expect(offlineAccount("broken")).toBeNull();
  expect(devicePass({...owner,demo:true},10)).toBeNull();
});
it("recovers the correct offline workspace view without enabling account or admin routes",()=>{
  expect(offlineRoute("/launch")).toMatchObject({initialView:"pipeline"});
  expect(offlineRoute("/projects/test-1")?.projectId).toBe("test-1");
  expect(offlineRoute("/dashboard?view=templates")?.section).toBe("templates");
  expect(offlineRoute("/admin")).toBeNull();
  expect(offlineRoute("/api/account")).toBeNull();
});
