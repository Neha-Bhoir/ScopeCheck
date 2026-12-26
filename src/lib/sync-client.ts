import {decodeProjects,isProjectData,STORAGE_KEY,type ProjectStorage} from "./storage";
import type {ProjectData} from "./projects";
import {queueOffline,tellWorker} from "./offline-workspace";
import {emptyWorkspace,canonical,manifest,mergeWorkspace,type Manifest,maxWorkspaceBytes} from "./workspace-sync";

export type SyncState="Syncing…"|"Saved"|"Offline"|"Sync failed"|"Conflict"|"Sign in again"|"Plan limit"|"Storage limit"|"Local storage error";
type Base={revision:number;hashes:Manifest};
type Resolution="local"|"cloud";
function read(raw:string|null){
  if(raw===null)return {data:emptyWorkspace,base:undefined};
  const record=JSON.parse(raw);
  const data=decodeProjects(raw);
  if(!data?.samplesLoaded)throw Error("Local storage error");
  return {data,base:(record as {cloud?:Base}).cloud};
}

export function preserveBase(previous:string|null,value:string){
  const cloud=previous && JSON.parse(previous).cloud;
  if(!cloud)return value;
  // Local edits omit the revision. Server commits supply a new one that must win.
  const next=JSON.parse(value);
  return next.cloud ? value : JSON.stringify({...next,cloud,pending:true});
}

export function verifiedCopy(raw:string|null,cloud:unknown){
  if(!raw || !isProjectData(cloud))return false;
  const local=decodeProjects(raw);
  return !!local && canonical({...local,templates:local.templates??[]})===canonical({...cloud,templates:cloud.templates??[]});
}

async function exchange(account:string,payload:object){
  const body=JSON.stringify({account,...payload});
  const bytes=new TextEncoder().encode(body).length;
  if(bytes>maxWorkspaceBytes)throw Error("Storage limit");
  const response=await fetch("/api/workspace",{method:"POST",headers:{"content-type":"application/json"},body,
    keepalive:"data" in payload && bytes<=60000,cache:"no-store",signal:AbortSignal.timeout(18000)});
  if(response.status===409)return null;
  if(!response.ok)throw Error(response.status===401||response.status===403?"Sign in again":
    response.status===422?"Plan limit":response.status===413?"Storage limit":"Sync failed");
  const result=await response.json();
  if(!Number.isSafeInteger(result.revision))throw Error("Sync failed");
  return result;
}

export function startSync(account:string,storage:ProjectStorage,render:(value:ProjectData)=>void,status:(state:SyncState)=>void){
  let stopped=false,running=false,queued=false,timer:number|undefined;
  let conflictRevision:number|undefined;
  const raw=()=>storage.getItem(STORAGE_KEY);
  async function sync(choice?:Resolution){
    const initial=raw();
    const {data,base}=read(initial);
    // Save pending edits in one request. A stale revision falls through to the merge path.
    const localHashes=base ? await manifest(data) : undefined;
    if(base && localHashes && !choice && conflictRevision===undefined){
      if(stopped || raw()!==initial){queued=true;return;}
      if(canonical(localHashes)!==canonical(base.hashes)){
        const saved=await exchange(account,{revision:base.revision,data});
        if(saved){commit(data,saved.revision,localHashes,initial);return;}
        if(stopped || raw()!==initial){queued=true;return;}
      }
    }
    const remote=await exchange(account,{known:base?.revision});
    if(stopped)return;
    if(raw()!==initial || !remote){queued=true;return;}
    let next=data;
    if(remote.data===null && base && remote.revision===base.revision){
      if(canonical(localHashes)===canonical(base.hashes)){
        if(stopped || raw()!==initial){queued=true;return;}
        if(initial && JSON.parse(initial).pending){
          commit(data,base.revision,base.hashes,initial,false);
          return;
        }
        render(data);status("Saved");return;
      }
    }else{
      if(!isProjectData(remote.data) || !remote.data.samplesLoaded || (base && remote.revision<base.revision))throw Error("Sync failed");
      const merged=await mergeWorkspace(data,remote.data,base?.hashes??{},choice==="cloud");
      if(stopped || raw()!==initial){queued=true;return;}
      if(merged.conflict && (!choice || conflictRevision!==remote.revision)){
        conflictRevision=remote.revision;
        render(data);status("Conflict");return;
      }
      next=merged.data;
      if(!merged.changed){commit(next,remote.revision,await manifest(next),initial,false);return;}
    }
    const hashes=await manifest(next);
    if(stopped || raw()!==initial){queued=true;return;}
    const saved=await exchange(account,{revision:remote.revision,data:next});
    if(!saved){queued=true;return;}
    commit(next,saved.revision,hashes,initial);
  }
  function commit(data:ProjectData,revision:number,hashes:Manifest,initial:string|null,written=true){
    if(stopped)return;
    const latest=raw();
    if(latest!==initial){
      // Rebase edits made while saving, but never replace another tab's newer snapshot.
      const current=read(latest);
      if(written && latest && revision>(current.base?.revision??0) && canonical(read(initial).data)===canonical(data)){
        storage.setItem(STORAGE_KEY,JSON.stringify({...current.data,version:1,cloud:{revision,hashes}}));
      }
      queued=true;return;
    }
    const encoded=JSON.stringify({...data,version:1,cloud:{revision,hashes}});
    try{if(encoded!==initial)storage.setItem(STORAGE_KEY,encoded);}
    catch{render(data);status("Local storage error");return;}
    conflictRevision=undefined;
    tellWorker({type:"forget",account});
    render(data);status("Saved");
  }
  async function run(choice?:Resolution){
    if(stopped)return;
    if(running){queued=true;return;}
    window.clearTimeout(timer);timer=undefined;
    running=true;queued=false;
    try{
      if(!navigator.onLine)throw Error("Offline");
      await sync(choice);
    }catch(error){
      if(!stopped){
        try{
          if(raw()===null)storage.setItem(STORAGE_KEY,JSON.stringify({...emptyWorkspace,version:1}));
          render(read(raw()).data);
        }catch{status("Local storage error");return;}
        const reason=error instanceof Error?error.message:"";
        if(!navigator.onLine || reason==="Sync failed" || error instanceof TypeError)queueOffline(account,raw());
        status(!navigator.onLine?"Offline":(["Plan limit","Storage limit","Sign in again","Local storage error"].includes(reason)?reason as SyncState:"Sync failed"));
      }
    }finally{
      running=false;
      if(queued && !stopped){
        if(document.hidden && timer!==undefined)void run();
        else schedule();
      }
    }
  }
  function schedule(){
    if(!navigator.onLine){
      queueOffline(account,raw());
      status("Offline");
      return;
    }
    status("Syncing…");
    window.clearTimeout(timer);
    timer=window.setTimeout(()=>void run(),500);
  }
  const refresh=()=>{if(!document.hidden)void run();};
  const visibility=()=>{
    if(!document.hidden || timer!==undefined)void run();
  };
  const changed=(event:StorageEvent)=>{if(event.key===account+":"+STORAGE_KEY)refresh();};
  const offline=()=>{
    if(timer!==undefined || running)queueOffline(account,raw());
    status("Offline");
  };
  window.addEventListener("online",refresh);
  window.addEventListener("offline",offline);
  window.addEventListener("storage",changed);
  window.addEventListener("focus",refresh);
  document.addEventListener("visibilitychange",visibility);
  const interval=window.setInterval(refresh,30000);
  void run();
  return {schedule,run,stop(){
    stopped=true;
    window.clearTimeout(timer);window.clearInterval(interval);
    window.removeEventListener("online",refresh);
    window.removeEventListener("offline",offline);
    window.removeEventListener("storage",changed);
    window.removeEventListener("focus",refresh);
    document.removeEventListener("visibilitychange",visibility);
  }};
}
