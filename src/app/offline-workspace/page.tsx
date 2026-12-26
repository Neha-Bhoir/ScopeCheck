"use client";

import {useEffect, useState} from "react";
import {Dashboard} from "../../components/dashboard";
import {offlineRoute, passKey, readOffline} from "../../lib/offline-workspace";

export default function OfflineWorkspace(){
  const [owner,setOwner]=useState<ReturnType<typeof readOffline>>();
  useEffect(()=>{
    if(location.pathname==="/offline-workspace" && navigator.onLine){
      location.replace("/dashboard");
      return;
    }
    const initial=readOffline();
    setOwner(initial);
    const check=()=>{
      const next=readOffline();
      if(!next || next.id!==initial?.id) setOwner(null);
      else setOwner(current=>current?.plan===next.plan ? current : next);
    };
    const changed=(event:StorageEvent)=>{
      if(event.key===passKey || !event.key)check();
    };
    const timer=setInterval(check,60000);
    window.addEventListener("storage",changed);
    return ()=>{clearInterval(timer);window.removeEventListener("storage",changed);};
  },[]);
  if(owner===undefined)return <main className="pro p-8" role="status">Opening workspace…</main>;
  if(!owner)return <main className="pro grid min-h-svh place-items-center p-5">
    <section className="pro-card max-w-sm"><h1>You're offline</h1>
      <p className="pro-muted my-4">Connect to the internet to open your account on this device.</p>
      <a className="pro-button" href="/dashboard">Try again</a>
    </section>
  </main>;
  return <Dashboard account={owner} offlineShell {...offlineRoute(location.pathname+location.search)}/>;
}
