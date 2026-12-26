"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { day, type PlanStatus } from "../lib/subscription";

export const PlanContext = createContext<{ status?: PlanStatus }>({});

export function PlanActions() {
  const { status } = useContext(PlanContext);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(action: "start-trial" | "request-pro") {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/account", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({action})});
      const result = await response.json();
      if (!response.ok) throw Error(result.error || "Please try again.");
      if (result.status.kind === "trial") router.replace("/dashboard");
      router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Try again."); }
    finally { setBusy(false); }
  }
  return <div className="plan-actions">
    {status?.kind === "pending" ? <>
      <p>Request received · Free access until approval</p>
      <small>We’ll contact you for payment. This request expires {new Date(status.end).toISOString().slice(0,16).replace("T"," ")} UTC.</small>
    </> : status?.kind === "trial" || status?.kind === "paid" ? <p>Pro is active.</p> : <>
      {(status?.eligible ?? true) && <button type="button" disabled={busy} className="pro-button" onClick={() => submit("start-trial")}>Start 7-day free trial</button>}
      <button type="button" className="pro-button secondary" disabled={busy} onClick={() => submit("request-pro")}>Request Pro · ₹99/month</button>
      <small>We’ll contact you for payment. Approval requires verification within 24 hours.</small>
    </>}
    {error && <span role="alert">{error}</span>}
  </div>;
}

export function PlanNotice({accountId}: {accountId:string}) {
  const { status } = useContext(PlanContext);
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [message,setMessage] = useState("");
  useEffect(() => {
    if (!status) return;
    const {kind,end} = status;
    const ended = kind === "free" ? status.ended : undefined;
    function check() {
      const remaining = end - Date.now();
      if (kind !== "free" && remaining <= 0) {
        router.refresh();
        return;
      }
      if (kind === "pending" || !end || remaining > day) return;
      const key = ["plan",accountId,kind,end].join(":");
      try {
        if (sessionStorage.getItem(key)) return;
        sessionStorage.setItem(key,"1");
      } catch { /* Storage may be disabled. */ }
      setMessage(kind === "free"
        ? ended === "request" ? "Payment request expired" : ended === "trial" ? "Your Pro trial has ended" : "Your Pro plan has ended"
        : kind === "trial" ? "Your trial ends within 24 hours" : "Pro ends within 24 hours");
      dialog.current?.showModal();
    }
    check();
    const timer = window.setInterval(() => {
      if (kind === "pending") router.refresh();
      else check();
    },30000);
    const expiry = kind !== "free" && end > Date.now() ? window.setTimeout(check,Math.min(end-Date.now()+100,2147483647)) : undefined;
    window.addEventListener("focus",check);
    return () => {
      clearInterval(timer);
      clearTimeout(expiry);
      window.removeEventListener("focus",check);
    };
  },[accountId,status,router]);
  useEffect(() => {
    if (status && (status.kind === "pending" || (status.kind !== "free" && status.end - Date.now() > day))) {
      dialog.current?.close();
    }
  }, [status]);
  return <dialog className="pro-dialog plan-dialog" ref={dialog} aria-labelledby="plan-notice-title">
    <h2 id="plan-notice-title">{message}</h2>
    {status?.kind === "free" ? <><p>You’re on Free. Your projects are saved.</p><PlanActions/></> :
      <p>Continue for ₹99/month. Request Pro in Settings when your access ends.</p>}
    <button className="pro-button secondary mt-4" onClick={()=>dialog.current?.close()}>Close</button>
  </dialog>;
}
