"use client";
import {useRef,useState} from "react";
import {exchange,verifiedCopy} from "../lib/sync-client";
import {decodeProjects,STORAGE_KEY} from "../lib/storage";

export function WorkspaceBackup({account}:{account:string}){
  const key=account+":"+STORAGE_KEY;
  const dialog=useRef<HTMLDialogElement>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function download(previous=false){
    setError("");
    try{
      const data=previous?(await exchange(account,{backup:true})).data:decodeProjects(localStorage.getItem(key)??"");
      if(!data){setError(previous?"No previous cloud version available.":"Device backup unavailable.");return;}
      const url=URL.createObjectURL(new Blob([JSON.stringify({...data,version:1},null,2)],{type:"application/json"}));
      const a=document.createElement("a");
      a.download=previous?"scopecheck-previous.json":"scopecheck-workspace.json";a.href=url;a.click();
      setTimeout(()=>URL.revokeObjectURL(url),10000);
    }catch{setError("Device backup unavailable. Check storage and try again.");}
  }
  async function clear(){
    setBusy(true);
    try{
      const snapshot=await exchange(account,{});
      const local=localStorage.getItem(key);
      if(!verifiedCopy(local,snapshot?.data))throw Error();
      const response=await fetch("/api/account",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"logout"})});
      if(!response.ok)throw Error();
      if(localStorage.getItem(key)===local)localStorage.removeItem(key);
      window.location.replace("/login");
    }catch{
      setError("Could not verify a matching cloud copy. Device data kept. Wait for Saved and try again.");
      dialog.current?.close();setBusy(false);
    }
  }
  return <section className="pro-card">
    <h2>Cloud sync</h2>
    <p className="pro-muted">Projects and templates sync across devices. Wait for Saved before clearing site data.</p>
    <div className="pro-actions mt-4">
      <button className="pro-button secondary" onClick={()=>download()}>Download backup</button>
      <button className="pro-button secondary" onClick={()=>download(true)}>Previous cloud version</button>
      <button className="pro-button secondary" onClick={()=>{setError("");dialog.current?.showModal();}}>Clear device copy</button>
    </div>
    {error&&<p role="alert" className="pro-error">{error}</p>}
    <dialog className="pro-dialog" ref={dialog} onCancel={e=>{if(busy)e.preventDefault();}}>
      <h2>Clear projects from this device?</h2>
      <p className="pro-muted">We’ll verify your cloud copy first, then sign you out. Your synced projects will return when you sign back in.</p>
      <div className="pro-actions mt-4">
        <button disabled={busy} className="pro-button secondary" onClick={()=>dialog.current?.close()}>Cancel</button>
        <button disabled={busy} className="pro-button" onClick={clear}>{busy?"Verifying…":"Clear and sign out"}</button>
      </div>
    </dialog>
  </section>;
}
