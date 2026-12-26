"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Activity, ArrowRight, Check, Clock3, Gem, Inbox, LayoutDashboard, LoaderCircle, LockKeyhole, LogOut, RefreshCw, Search, ShieldCheck, SquareCheck, Users, X } from "lucide-react";
import Link from "next/link";
import { totals, type AdminData, type RequestRow, type Customer, type Decision } from "../lib/admin";
import { day } from "../lib/subscription";

const tabs = ["Overview","Users","Requests","Subscriptions","Activity"] as const;
const icons = [LayoutDashboard,Users,Inbox,Gem,Activity];
const date = (ms:number|null) => ms ? new Date(ms).toLocaleString("en-IN",{day:"numeric",month:"short",year:"numeric",hour:"numeric",minute:"2-digit"}) : "—";
class SignedOut extends Error {}
async function call<T>(action:string, fields:Record<string,unknown> = {}):Promise<T> {
  const response = await fetch("/api/admin",{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({action,...fields}), signal:AbortSignal.timeout(18000)});
  const data = await response.json();
  if (response.status===401) throw new SignedOut(data.error);
  if (!response.ok) throw Error(data.error || "Please try again.");
  return data;
}
const message = (error:unknown) => error instanceof Error && error.name==="Error" ? error.message : "Connection interrupted. Refresh to check the latest status.";

function OwnerLogin({onLogin,onCancel}:{onLogin:()=>Promise<void>;onCancel?:()=>void}) {
  const [mode,setMode] = useState<"login"|"invite"|"setup"|"recover"|"reset">(onCancel?"recover":"login");
  const [busy,setBusy] = useState(false);
  const [identity,setIdentity]=useState("");
  const recovering=mode==="recover"||mode==="reset";
  const [info,setInfo] = useState(()=>!onCancel && typeof window!=="undefined" && window.location.search==="?reset=done"?"Password changed. Sign in again.":"");
  async function sendCode(id:string){
    setBusy(true);setInfo("");
    try {
      await call(onCancel?"change-code":"recover",{id});
      setIdentity(id);setMode("reset");
      setInfo(onCancel?"New code sent to your private inbox. Valid for 10 minutes.":"If the Admin ID matches, check your private inbox. Code valid for 10 minutes.");
    }catch(err){setInfo(message(err));}
    finally{setBusy(false);}
  }
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    if(mode==="recover")return sendCode(String(fields.id).trim());
    setBusy(true); setInfo("");
    try {
      if ((mode==="setup"||mode==="reset") && fields.password!==fields.confirmation) throw Error("Passwords do not match.");
      await call(mode,{id:fields.id,password:fields.password,code:fields.code});
      if(mode==="reset"){window.location.replace("/admin?reset=done");return;}
      form.reset();
      if (mode==="login") await onLogin();
      if (mode==="invite") { setMode("setup"); setInfo("If setup is available, check the owner inbox. The code lasts 15 minutes."); }
      if (mode==="setup") { setMode("login"); setInfo("Setup complete. Sign in to continue."); }
    } catch (err) { setInfo(message(err)); }
    finally { setBusy(false); }
  }
  return <div className="owner-login"><section>
    <Link href="/" className="owner-brand"><SquareCheck/> ScopeCheck</Link>
    <div className="owner-mark"><ShieldCheck/></div>
    <h1>{recovering?"Reset admin password":mode==="login"?"Admin sign in":"Set up admin access"}</h1>
    <p>{recovering?"Enter your Admin ID. The code goes to your private recovery inbox.":mode==="login"?"Manage accounts and Pro requests.":"Only the owner can complete setup. Existing credentials cannot be replaced here."}</p>
    <form className="pro-form" key={mode} onSubmit={submit}>
      {mode==="setup" && <label>Private setup code<input type="password" autoComplete="off" name="code" required maxLength={64}/></label>}
      {mode!=="invite" && <>
        <label>Admin ID<input autoComplete="username" autoCapitalize="none" name="id" required minLength={8} maxLength={128} defaultValue={identity} readOnly={mode==="reset"} placeholder="Your admin ID"/></label>
        {mode==="reset" && <label>Email code<input name="code" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}" maxLength={6}/></label>}
        {mode!=="recover" && <label>{mode==="reset"?"New password":"Password"}<input type="password" autoComplete={mode!=="login"?"new-password":"current-password"} name="password" required minLength={16} maxLength={128} placeholder={mode!=="login"?"At least 16 characters":"Your password"}/></label>}
        {(mode==="setup"||mode==="reset") && <label>Confirm password<input type="password" name="confirmation" autoComplete="new-password" required/></label>}
      </>}
      {info && <p role="status">{info}</p>}
      <button className="pro-button" disabled={busy}>{busy?"Please wait…":mode==="recover"?"Send OTP":mode==="reset"?"Save password":mode==="invite"?"Send private setup code":mode==="setup"?"Create admin account":"Sign in"}<ArrowRight size={16}/></button>
    </form>
    {mode==="reset" && <div className="flex flex-wrap justify-between">
      <button className="owner-link" disabled={busy} onClick={()=>sendCode(identity)}>Resend OTP</button>
      <button className="owner-link" disabled={busy} onClick={()=>{setMode("recover");setInfo("");}}>Edit Admin ID</button>
    </div>}
    {mode==="login" && <button className="owner-link" disabled={busy} onClick={()=>{setMode("recover");setInfo("");}}>Forgot password?</button>}
    {recovering && <button className="owner-link" disabled={busy} onClick={()=>{if(onCancel)onCancel();else {setMode("login");setInfo("");}}}>Cancel</button>}
    {!recovering && <button className="owner-link" disabled={busy} onClick={()=>{setMode(mode==="login"?"invite":"login");setInfo("");}}>{mode==="login"?"First-time owner setup":"Back to sign in"}</button>}
    {mode==="invite" && <button className="owner-link" disabled={busy} onClick={()=>setMode("setup")}>I have a setup code</button>}
  </section></div>;
}

function Identity({user}:{user?:Customer}) {
  return <div className="owner-who"><strong>{user?.name || user?.email || "Deleted account"}</strong>
    {user && <>{user.name && <span>{user.email}</span>}<small>{user.id}</small></>}</div>;
}
function Badge({label}:{label:string}) {
  return <span className="owner-tag" data-status={label}>{label==="paid"?"Paid Pro":label}</span>;
}

export function AdminConsole() {
  const [changing,setChanging]=useState(false);
  const [data,setData] = useState<AdminData|null>();
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  const [tab,setTab] = useState<typeof tabs[number]>("Overview");
  const [query,setQuery] = useState("");
  const [filter,setFilter] = useState("all");
  const [decision,setDecision] = useState<{row:RequestRow;action:Decision}>();
  const dialog = useRef<HTMLDialogElement>(null);
  const sequence = useRef(0);
  const refresh = useCallback(async () => {
    const n=++sequence.current;
    setBusy(true);setError("");
    try {
      const result = await call<AdminData>("overview");
      if(n===sequence.current) setData(result);
    } catch(err) {
      if(n!==sequence.current) return;
      if(err instanceof SignedOut){setDecision(undefined);setData(null);}
      else setError(message(err));
    } finally { if(n===sequence.current)setBusy(false); }
  },[]);
  useEffect(()=>{void refresh();},[refresh]);
  useEffect(()=>{
    if(!data)return;
    let last=Date.now();
    const active=()=>{if (Date.now()-last>=20*60000) tick(); else last=Date.now();};
    const tick=()=>{
      if(Date.now()-last>=20*60000){
        sequence.current++;setDecision(undefined);setData(null);
        void call("logout").catch(()=>undefined);return;
      }
      if(!document.hidden && Date.now()-last<60000 && !dialog.current?.open) void refresh();
    };
    const timer=setInterval(tick,30000);
    window.addEventListener("pointerdown",active);
    window.addEventListener("keydown",active);
    window.addEventListener("focus",tick);
    window.addEventListener("pageshow",tick);
    return ()=>{clearInterval(timer);window.removeEventListener("pointerdown",active);window.removeEventListener("keydown",active);window.removeEventListener("focus",tick);window.removeEventListener("pageshow",tick);};
  },[Boolean(data),refresh]);
  useEffect(()=>{if(decision) dialog.current?.showModal();},[decision]);
  if(data===undefined) return <div className="owner-login">{error?<section>
    <p role="alert">{error}</p>
    <button className="pro-button" onClick={refresh}>Retry connection</button>
  </section>:<LoaderCircle className="animate-spin" aria-label="Checking access"/>}</div>;
  if(!data) return <OwnerLogin onLogin={async()=>{setData(undefined);await refresh();}}/>;
  if(changing)return <OwnerLogin onLogin={refresh} onCancel={()=>setChanging(false)}/>;
  const counts=totals(data.users);
  const users=new Map(data.users.map(u=>[u.id,u]));
  const overview=tab==="Overview";
  const people=tab==="Users"||tab==="Subscriptions";
  const search=query.trim().toLowerCase();
  function matches(user?:Customer,id="") {
    return [user?.name,user?.email,user?.id,user?.phone,id].join(" ").toLowerCase().includes(search);
  }
  const customers=data.users.filter(u=>matches(u) && (filter==="all"||u.plan===filter));
  const requests=data.requests.filter(r=>(overview?r.state==="pending":tab==="Activity"?r.state!=="pending":true)
    && (filter==="all"||filter===r.state) && matches(users.get(r.user||""),r.id));
  if(tab==="Activity") requests.sort((a,b)=>(b.at||0)-(a.at||0));
  const go=(next:typeof tab)=>{setTab(next);setFilter("all");setQuery("");setError("");};
  async function confirm(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!decision || busy)return;
    const fields=new FormData(event.currentTarget);
    setBusy(true);setError("");
    try{
      await call(decision.action,{id:decision.row.id,reference:fields.get("reference"),confirmed:fields.has("confirmed")});
      dialog.current?.close();setDecision(undefined);await refresh();
    }catch(err){
      if(err instanceof SignedOut){setDecision(undefined);setData(null);}
      else setError(message(err));
    }finally{setBusy(false);}
  }
  return <div className="owner-shell">
    <header><div className="owner-brand"><SquareCheck/>ScopeCheck <small>Admin</small></div>
      <button type="button" onClick={()=>setChanging(true)}>Change password</button>
      <button type="button" disabled={busy} onClick={async()=>{setBusy(true);try{await call("logout");window.location.replace("/admin");}catch{setError("Sign out failed. Try again.");setBusy(false);}}}><LogOut size={16}/> Sign out</button>
    </header>
    <nav aria-label="Admin sections">{tabs.map((name,i)=>{const Icon=icons[i];return <button key={name} aria-current={tab===name?"page":undefined} onClick={()=>go(name)}><Icon size={17}/>{name}</button>;})}</nav>
    <div className="owner-title"><div><small>Owner workspace</small><h1>{tab}</h1></div>
      <button aria-label="Refresh accounts" disabled={busy} onClick={refresh}><RefreshCw size={17}/></button></div>
    {error && !decision && <p role="alert">{error}</p>}
    {overview && <div className="owner-stats">{[["Registered",data.users.length],["Free",counts.free],["Trials",counts.trial],["Paid Pro",counts.paid],["Pending",counts.pending]].map(([name,value])=><article key={name}><span>{name}</span><strong>{value}</strong></article>)}</div>}
    <section className="owner-list">
      <div className="owner-toolbar"><h2>{overview?"Pending requests":tab==="Activity"?"Decision history":people?"Registered accounts":"Pro requests"} <small>{people?customers.length:requests.length}</small></h2>
      {!overview && <div><label><Search size={16}/><input aria-label="Search records" placeholder="Search name, email or ID" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <select value={filter} aria-label="Filter status" onChange={e=>setFilter(e.target.value)}>{["all",...(people?["free","trial","paid"]:tab==="Activity"?["approved","declined","expired"]:["pending","approved","declined","expired"])].map(v=><option key={v} value={v}>{v==="paid"?"Paid Pro":v[0].toUpperCase()+v.slice(1)}</option>)}</select></div>}</div>
      {people?customers.map(u=><article key={u.id}>
        <Identity user={u}/><span>{u.phone || "No phone"}</span><div><Badge label={u.plan}/>{u.pending && <Badge label="pending"/>}</div><span>{u.end?"Ends "+date(u.end):"No expiry"}</span>
      </article>):requests.map(row=><article key={row.id}>
        <Identity user={users.get(row.user||"")}/>
        <div><Badge label={row.state}/><small>Request · {row.id}</small><span>{row.at?(row.state==="expired"?"System":"Owner")+" · "+date(row.at):"Expires "+date(row.expires)}</span>
        {row.state==="approved" && row.at && <span>Pro until {date(row.at+30*day)}</span>}</div>
        <div><span>Owner email · {row.ownerMail}</span>{row.customerMail && <span>User email · {row.customerMail}</span>}</div>
        {row.state==="pending" && row.user && <div className="owner-choices">
          <button disabled={busy} onClick={()=>{setError("");setDecision({row,action:"declined"});}}><X size={15}/>Decline</button>
          <button disabled={busy} className="accept" onClick={()=>{setError("");setDecision({row,action:"approved"});}}><Check size={15}/>Approve</button></div>}
      </article>)}
      {!(people?customers.length:requests.length) && <div className="owner-empty"><Inbox/> {overview?"No requests waiting":"No matching records"}</div>}
    </section>
    <footer><LockKeyhole size={14}/> Private workspace · Sessions lock after 20 minutes of inactivity</footer>
    {decision && <dialog className="pro-dialog" ref={dialog} onCancel={e=>{if(busy)e.preventDefault();}} onClose={()=>{setDecision(undefined);setError("");}}>
      <form onSubmit={confirm} className="pro-form">
        <h2>{decision.action==="approved"?"Activate Pro for 30 days?":"Decline this request?"}</h2>
        <Identity user={users.get(decision.row.user||"")}/><small>Request · {decision.row.id}</small>
        {decision.action==="approved"?<>
          <label>Payment reference<input name="reference" required maxLength={80} minLength={6} autoComplete="off" placeholder="Transaction ID from your payment record"/></label>
          <label className="owner-verify"><input name="confirmed" type="checkbox" required/>I verified receipt of ₹99 for this account.</label>
        </>:<p>The user stays on Free and receives a notification.</p>}
        {error && <p role="alert">{error}</p>}
        <div className="owner-choices"><button type="button" disabled={busy} onClick={()=>dialog.current?.close()}>Cancel</button>
          <button className="accept" disabled={busy}>{busy?"Saving…":decision.action==="approved"?"Activate Pro":"Confirm decline"}</button></div>
      </form>
    </dialog>}
  </div>;
}
