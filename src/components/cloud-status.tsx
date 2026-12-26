"use client";
import {CloudCheck, CloudOff, RefreshCw} from "lucide-react";
import Link from "next/link";
import type { SyncState } from "../lib/sync-client";

export function CloudStatus({state,run}:{state:SyncState;run:(choice?:"local"|"cloud")=>void}){
  const Icon=state==="Saved"?CloudCheck:state==="Syncing…"?RefreshCw:CloudOff;
  return <div className="cloud-status" data-state={state}>
    <span role="status"><Icon size={16}/>{state==="Syncing…"?"Saving…":state}</span>
    {state==="Conflict"?<>
      <span>Same item edited on two devices. Choose the version to keep.</span>
      <button onClick={()=>run("local")}>Keep this device</button>
      <button onClick={()=>run("cloud")}>Use cloud version</button>
    </>:state==="Sign in again"?<Link href="/login">Sign in</Link>:
      state==="Plan limit"?<span>Saved locally. Check your plan before syncing more projects.</span>:
      state==="Storage limit"?<span>Only on this device. Workspace exceeds 2 MB.</span>:
      state==="Local storage error"?<span>Check device storage.</span>:
      state==="Sync failed"?<button onClick={()=>run()}>Retry</button>:null}
  </div>;
}
