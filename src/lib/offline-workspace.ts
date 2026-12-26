import { day, type PlanStatus } from "./subscription";
import { workspaceView } from "./workspace-navigation";
import { decodeProjects, STORAGE_KEY } from "./storage";

export const passKey="scopecheck:offline-owner";
const generationKey="scopecheck:offline-generation";
export function generation(){
  try{return localStorage.getItem(generationKey);}catch{return null;}
}
type Owner={id:string; demo:boolean; plan:"free"|"pro"; status?:PlanStatus};

// A convenience for reopening local files only. Never used for API authorization.
export function devicePass(owner:Owner,now=Date.now()){
  if(owner.demo)return null;
  const plan=owner.status;
  const proUntil=owner.plan==="pro" && (plan?.kind==="paid" || plan?.kind==="trial") ? plan.end : 0;
  return JSON.stringify({id:owner.id,expires:now+day,proUntil});
}
export function offlineAccount(raw:string|null,now=Date.now()){
  if(!raw)return null;
  try{
    const {id,expires,proUntil}=JSON.parse(raw);
    if(typeof id!=="string" || !id || !Number.isFinite(expires) || expires<=now || expires>now+day)return null;
    return {id,demo:false,email:"Offline workspace",plan:Number.isFinite(proUntil)&&proUntil>now?"pro" as const:"free" as const};
  }catch{return null;}
}
export function offlineRoute(path:string){
  const url=new URL(path,"https://local.invalid");
  const id=/^\/projects\/([^/]+)$/.exec(url.pathname)?.[1];
  if(!id && !["/","/offline-workspace","/dashboard","/launch"].includes(url.pathname))return null;
  return workspaceView(id?url.pathname:"/dashboard",id,url.searchParams.get("view"));
}

export function tellWorker(message:object){
  try{
    const workers=navigator.serviceWorker;
    if(workers?.controller)workers.controller.postMessage(message);
    else if(workers && process.env.NODE_ENV==="production")
      void workers.ready.then(reg=>reg.active?.postMessage(message)).catch(()=>{});
  }catch{ /* The foreground save path also works without a service worker. */ }
}
export function forgetOffline(account?:string){
  try{
    if(!account || JSON.parse(localStorage.getItem(passKey) || "{}").id===account){
      localStorage.removeItem(passKey);
      localStorage.setItem(generationKey,crypto.randomUUID());
    }
  }catch{ /* Storage unavailable. */ }
  tellWorker({type:"forget",account});
}
export function rememberOffline(owner:Owner){
  try{
    const pass=devicePass(owner);
    if(pass)localStorage.setItem(passKey,pass);
  }catch{ /* The workspace already reports device storage failures. */ }
}
export function queueOffline(account:string,raw:string|null){
  try{
    if(!raw || offlineAccount(localStorage.getItem(passKey))?.id!==account)return;
    const data=decodeProjects(raw);
    const record=JSON.parse(raw);
    const revision=record.cloud?.revision;
    if(record.pending && data && Number.isSafeInteger(revision))tellWorker({type:"queue",account,revision,data});
  }catch{ /* The durable local snapshot will be retried on foreground reconnect. */ }
}
export function readOffline(){
  try{
    const owner=offlineAccount(localStorage.getItem(passKey));
    if(owner && decodeProjects(localStorage.getItem(owner.id+":"+STORAGE_KEY)??""))return owner;
  }catch{ /* Missing or unreadable local copy. */ }
  return null;
}
