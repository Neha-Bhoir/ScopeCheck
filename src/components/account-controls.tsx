"use client";

import { PlanActions } from "./plan-controls";
import { accountHeaders } from "../lib/app-mode";
import { proPrice } from "../lib/access";
import { takeRecoveryEmail } from "../lib/account-storage";
import { forgetOffline } from "../lib/offline-workspace";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, FileCheck2, Gem, Layers3, LockKeyhole, LogOut, ScanText, TrendingUp, X } from "lucide-react";
import type { AccountProfile } from "../lib/account-profile";

class AccessPaused extends Error {
  constructor(public ticket:string,public state:string){super("Account suspended");}
}

function ReviewForm({access,email,cancel}:{access:AccessPaused;email:string;cancel:()=>void}){
  const [stage,setStage]=useState(access.state);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function send(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const fields=Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);setError("");
    try{
      await accountRequest({...fields,action:"review",ticket:access.ticket});
      setStage("pending");
    }catch(err){setError(err instanceof Error?err.message:"Please try again.");}
    finally{setBusy(false);}
  }
  return <section className="pro-form" aria-live="polite">
    <strong>Account suspended</strong>
    {stage==="pending"?<p>Your review is pending. We’ll email you the decision.</p>:
     stage==="closed"?<p>Your account remains suspended. <a className="underline" href="/contact">Contact support</a></p>:
     stage==="available"?<><p>Think this was a mistake? Ask us to review your account.</p>
       <button className="pro-button" onClick={()=>setStage("form")}>Request review</button></>:
     <form className="pro-form" onSubmit={send}>
       <label>Name<input name="name" autoComplete="name" maxLength={100} required/></label>
       <label>Registered email<input name="email" type="email" defaultValue={email} maxLength={254} required/></label>
       <label>Message<textarea name="message" rows={3} required maxLength={1000} placeholder="Tell us why we should restore access."/></label>
       {error&&<p role="alert" className="pro-error">{error}</p>}
       <button className="pro-button" disabled={busy}>{busy?"Sending…":"Submit review request"}</button>
     </form>}
    <button type="button" className="pro-button secondary" disabled={busy} onClick={cancel}>Back to sign in</button>
  </section>;
}

class ExistingAccountError extends Error {}

export async function accountRequest(input: Record<string, unknown>) {
  const response = await fetch("/api/account", { method: "POST", headers: accountHeaders(), body: JSON.stringify(input) });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    if (response.status===403 && body?.code==="SUSPENDED")throw new AccessPaused(body.ticket,body.state);
    if (response.status === 409 && body?.code === "ACCOUNT_EXISTS") throw new ExistingAccountError(body.error);
    throw Error(body?.error ?? "Could not complete the request. Try again.");
  }
  if(["logout","login","signup","demo","delete-account"].includes(String(input.action)))forgetOffline();
  return await response.json() as { ok?: boolean; admin?: boolean; localDemo?: boolean; profile?: AccountProfile };
}

export function DemoButton({ label = "Try demo account", inline = false, fullWidth = false, secondary = false }: { label?: string; inline?: boolean; fullWidth?: boolean; secondary?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  return <div>
    <button className={`${inline ? "landing-text-link" : secondary ? "pro-button secondary" : "pro-button"}${fullWidth ? " w-full" : ""}`} type="button" disabled={busy} onClick={async () => {
      setBusy(true); setError("");
      try { const result = await accountRequest({ action: "demo" }); router.push(result.localDemo ? "/demo" : "/dashboard"); router.refresh(); }
      catch (error) { setError(error instanceof Error ? error.message : "Demo is unavailable."); setBusy(false); }
    }}>{busy ? "Opening demo…" : label} <ArrowRight size={16} strokeWidth={1.5} /></button>
    {error && <p role="alert" className="pro-error">{error}</p>}
  </div>;
}

export function AccountForm({ mode, proIntent = false, onExistingAccount, passwordReset = false }: {
  mode: "login" | "signup";
  proIntent?: boolean;
  onExistingAccount: () => void;
  passwordReset?: boolean;
}) {
  const [paused,setPaused]=useState<{access:AccessPaused;email:string}>();
  const emailInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!passwordReset || mode !== "login") return;
    try {
      const email = takeRecoveryEmail(window.sessionStorage);
      if (email && emailInput.current) emailInput.current.value = email;
    } catch { /* The user can enter their email manually. */ }
  }, [passwordReset, mode]);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError("");
    const form = new FormData(event.currentTarget);
    try {
      const identity = String(form.get("email")).trim();
      if (mode === "login" && !identity.includes("@")) {
        const reply = await fetch("/api/admin", { method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify({action:"login",id:identity,password:form.get("password")}) });
        if (!reply.ok) throw Error((await reply.json()).error);
        window.location.replace("/admin");
        return;
      }
      const login = await accountRequest({ action: mode, email: form.get("email"), password: form.get("password"),
        ...(mode === "signup" ? { firstName: form.get("firstName"), lastName: form.get("lastName") } : {}) });
      if (login.admin) { window.location.replace("/admin"); return; }
      if (proIntent) {
        const result = await fetch("/api/account", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "start-trial" }) });
        if (!result.ok) { router.push("/settings?upgrade=1"); router.refresh(); return; }
      }
      router.push("/dashboard"); router.refresh();
    } catch (error) {
      if(error instanceof AccessPaused){setPaused({access:error,email:String(form.get("email")).trim()});setBusy(false);return;}
      if (error instanceof ExistingAccountError && mode === "signup") {
        setVisible(false);
        onExistingAccount();
      }
      setError(error instanceof Error ? error.message : "Unable to continue.");
      setBusy(false);
    }
  }
  if(paused && mode==="login")return <ReviewForm {...paused} cancel={()=>setPaused(undefined)}/>;
  return <form className="pro-form" onSubmit={submit}>
    {mode === "signup" && <div className="account-name-fields">
      <label>First name<input name="firstName" autoComplete="given-name" required maxLength={60} placeholder="First name" /></label>
      <label>Last name<input name="lastName" autoComplete="family-name" required maxLength={60} placeholder="Last name" /></label>
    </div>}
    <label>Email<input ref={emailInput} name="email" autoCapitalize="none" type={mode === "login" ? "text" : "email"} autoComplete={mode === "login" ? "username" : "email"} required placeholder="you@example.com" maxLength={254} /></label>
    <label>Password<span className="pro-password"><input key={mode} name="password" type={visible ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8} maxLength={128} required placeholder={mode === "login" ? "Enter your password" : "Create a password"} aria-describedby={mode === "signup" ? "password-hint" : undefined} /><button type="button" aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button></span>
      {mode === "signup" && <span id="password-hint" className="pro-muted">Use at least 8 characters.</span>}</label>
    {error && <p className="pro-error" role="alert">{error}</p>}
    <button className="pro-button" disabled={busy}>{busy ? "Please wait…" : mode === "signup" ? "Create free account" : "Sign in"}</button>
  </form>;
}

export function SignOut() {
  const router = useRouter();
  const [error, setError] = useState("");
  return <><button className="pro-button secondary" onClick={async () => {
    setError("");
    try { await accountRequest({ action: "logout" }); router.push("/"); router.refresh(); }
    catch { setError("Could not sign out. Try again."); }
  }}><LogOut size={16} aria-hidden="true" /> Sign out</button>{error && <p className="pro-error" role="alert">{error}</p>}</>;
}

export function UpgradeButton({ hiddenTrigger, initiallyOpen = false, feature, card = false, exhausted = false, onDismiss }: { hiddenTrigger?: boolean; initiallyOpen?: boolean; feature?: string; card?: boolean; exhausted?: boolean; onDismiss?: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  useEffect(() => {
    if (initiallyOpen && !dialog.current?.open) dialog.current?.showModal();
  }, [initiallyOpen]);
  return <>
    {!hiddenTrigger && !exhausted && <button type="button" className={feature ? "pro-button secondary locked-action" + (card ? " template-trigger" : "") : "pro-button"} onClick={() => dialog.current?.showModal()}>
      {feature ? <><LockKeyhole size={15} /> {feature} <span>Pro</span></> : "Upgrade to Pro"}
    </button>}
    <dialog ref={dialog} className="pro-dialog upgrade-dialog" aria-labelledby={title} onClose={onDismiss}>
      <header className="upgrade-hero">
        <div className="upgrade-hero-top"><span className="upgrade-emblem"><Gem size={26} strokeWidth={1.6} aria-hidden="true" /></span><button type="button" className="upgrade-close" aria-label="Close upgrade dialog" autoFocus onClick={() => dialog.current?.close()}><X size={20} strokeWidth={1.7} /></button></div>
        <div className="upgrade-heading"><div><h2 id={title}>Upgrade to Pro</h2><p>Everything in Free, plus</p></div><strong>{proPrice}/mo</strong></div>
      </header>
      {exhausted && <p className="upgrade-context">You’ve used all five included AI generations. Upgrade for continued AI access or add checklist items manually.</p>}
      {feature && <p className="upgrade-context">This feature requires Pro.</p>}
      <ul className="upgrade-features" aria-label="Pro features">
        <li><span className="upgrade-feature-icon"><Layers3 size={18} strokeWidth={1.7} aria-hidden="true" /></span><div><strong>Unlimited projects</strong><span>Custom templates for repeatable work</span></div></li>
        <li><span className="upgrade-feature-icon"><ScanText size={18} strokeWidth={1.7} aria-hidden="true" /></span><div><strong>AI-powered checklists</strong><span>Brief extraction and document uploads</span></div></li>
        <li><span className="upgrade-feature-icon"><TrendingUp size={18} strokeWidth={1.7} aria-hidden="true" /></span><div><strong>Scope change management</strong><span>Approvals, estimates, and cost impact</span></div></li>
        <li><span className="upgrade-feature-icon"><FileCheck2 size={18} strokeWidth={1.7} aria-hidden="true" /></span><div><strong>Client-ready reporting</strong><span>CSV exports and printable client sign-off</span></div></li>
      </ul>
      <footer className="upgrade-footer">
        <PlanActions/>
        <div className="upgrade-demo-note"><span>Explore all Pro features with sample projects.</span><DemoButton label="Try the Pro demo for free" inline /></div>
      </footer>
    </dialog>
  </>;
}
