import {it,vi,expect} from "vitest";
import {randomUUID} from "node:crypto";
import {previousWorkspace} from "./workspace";
import {accountDatabase,authenticate,currentAccount,deleteAccount,issueSession} from "./accounts";
import {createProject} from "../projects";
import {startSync,preserveBase,verifiedCopy,type SyncState} from "../sync-client";
import {loadProjects,saveProjects} from "../storage";
import {POST} from "../../app/api/workspace/route";
const cookies=vi.hoisted(()=>({token:""}));
vi.mock("next/headers",()=>({cookies:async()=>({get:()=>({value:cookies.token})})}));

it.runIf(process.env.SC_TEST_POSTGRES==="local")("syncs legacy data, edits offline, clears device, signs in again, restores and deletes",async()=>{
  vi.stubEnv("DATABASE_URL","postgres://postgres@127.0.0.1:55487/postgres");
  vi.stubEnv("SCOPECHECK_SESSION_SECRET",randomUUID());
  const db=await accountDatabase();
  let cache:string|null=null;
  const browser={getItem:()=>cache,setItem:(_:string,value:string)=>{cache=preserveBase(cache,value);}};
  const events=new EventTarget();
  vi.stubGlobal("window",Object.assign(events,{setInterval,clearInterval,setTimeout,clearTimeout}));
  vi.stubGlobal("document",new EventTarget());
  vi.stubGlobal("navigator",{onLine:true});
  vi.stubGlobal("fetch",async (_url:string,init:RequestInit)=>POST(new Request("https://app.test/api/workspace",{...init,headers:{origin:"https://app.test","content-type":"application/json"}})));
  let client:ReturnType<typeof startSync>|undefined;
  try{
    const email=randomUUID()+"@example.test",pass=randomUUID();
    await authenticate(email,pass,true);
    const login=async()=>{
      cookies.token=issueSession(await authenticate(email,pass,false));
      return (await currentAccount(cookies.token))!;
    };
    const account=await login();
    const project=createProject("Cloud restore","A homepage and login");
    const old={projects:[project],samplesLoaded:true};
    saveProjects(old,browser);
    let state:SyncState="Syncing…";
    const boot=()=>startSync(account.id,browser,()=>{},next=>{state=next;});
    client=boot();
    await vi.waitFor(()=>expect(state).toBe("Saved"),{timeout:7000});
    vi.stubGlobal("navigator",{onLine:false});
    const edited={...old,projects:[{...project,notes:"Offline note"}]};
    saveProjects(edited,browser);
    await client.run();
    expect(state).toBe("Offline");
    vi.stubGlobal("navigator",{onLine:true});
    await client.run();
    expect(state).toBe("Saved");
    expect(verifiedCopy(cache,edited)).toBe(true);
    expect(await previousWorkspace(account)).toEqual(old);
    client.stop();
    cache=null;
    cookies.token="";
    expect(await currentAccount(cookies.token)).toBeNull();
    const returned=await login();
    expect(returned.id).toBe(account.id);
    state="Syncing…";
    client=boot();
    await vi.waitFor(()=>expect(state).toBe("Saved"),{timeout:7000});
    expect(loadProjects(browser)).toEqual({ok:true,data:edited});
    saveProjects({projects:[],samplesLoaded:true},browser);
    await client.run();
    expect(await previousWorkspace(account)).toBeNull();
    await deleteAccount(returned,pass);
    expect(await db!`SELECT account FROM sc_workspace WHERE account=${account.id}`).toHaveLength(0);
  }finally{
    client?.stop();vi.unstubAllGlobals();vi.unstubAllEnvs();await db?.end();
  }
},30000);
