import type { ProjectData } from "./projects";
import {freeProjectLimit} from "./pro";

export const emptyWorkspace:ProjectData={projects:[],samplesLoaded:true};
export type Manifest=Record<string,string>;
export type Snapshot={revision:number;data:ProjectData};
export const maxWorkspaceBytes=2_000_000;

// PostgreSQL JSONB may reorder object keys.
export function canonical(value:unknown) {
  return JSON.stringify(value,(_,v)=>v && typeof v==="object" && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])) : v);
}
export async function manifest(data:ProjectData):Promise<Manifest>{
  const entries=[...data.projects.map(p=>["p:"+p.id,p] as const),...(data.templates??[]).map(t=>["t:"+t.id,t] as const)];
  return Object.fromEntries(await Promise.all(entries.map(async ([key,item])=>{
    const bytes=new TextEncoder().encode(canonical(item));
    const hash=await crypto.subtle.digest("SHA-256",bytes);
    return [key,Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,"0")).join("")];
  })));
}

export async function mergeWorkspace(local:ProjectData,remote:ProjectData,base:Manifest,preferCloud=false){
  const [left,right]=await Promise.all([manifest(local),manifest(remote)]);
  let conflict=false;
  function merge<T extends {id:string}>(prefix:string,a:readonly T[],b:readonly T[]){
    const localMap=new Map(a.map(item=>[item.id,item]));
    const cloudMap=new Map(b.map(item=>[item.id,item]));
    const result:T[]=[];
    for(const id of new Set([...localMap.keys(),...cloudMap.keys()])){
      const key=prefix+id;
      const both=left[key]!==right[key] && left[key]!==base[key] && right[key]!==base[key];
      if(both)conflict=true;
      const item=(left[key]===base[key] || (both && preferCloud)?cloudMap:localMap).get(id);
      if(item)result.push(item);
    }
    return result;
  }
  const projects=merge("p:",local.projects,remote.projects);
  const templates=merge("t:",local.templates??[],remote.templates??[]);
  return {data:{projects,samplesLoaded:true,...(templates.length?{templates}:{})},conflict,
    changed:canonical(await manifest({projects,templates,samplesLoaded:true}))!==canonical(right)};
}

export function allowedWrite(pro:boolean,previous:ProjectData,next:ProjectData){
  if(pro)return true;
  const ids=new Set(previous.projects.map(p=>p.id));
  if(next.projects.length>freeProjectLimit && next.projects.some(p=>!ids.has(p.id)))return false;
  return canonical(previous.templates??[])===canonical(next.templates??[]);
}
