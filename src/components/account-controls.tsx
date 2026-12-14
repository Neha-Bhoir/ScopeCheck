"use client";

import { proPrice } from "../lib/access";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole } from "lucide-react";

class ExistingAccountError extends Error {}

export async function accountRequest(input: Record<string, unknown>) {
  const response = await fetch("/api/account", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    if (response.status === 409 && body?.code === "ACCOUNT_EXISTS") throw new ExistingAccountError(body.error);
    throw Error(body?.error ?? "Could not complete the request. Try again.");
  }
  return await response.json() as { ok?: boolean; localDemo?: boolean };
}

export function DemoButton({ label = "Try demo account", inline = false }: { label?: string; inline?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  return <div>
    <button className={inline ? "landing-text-link" : "pro-button"} type="button" disabled={busy} onClick={async () => {
      setBusy(true); setError("");
      try { const result = await accountRequest({ action: "demo" }); router.push(result.localDemo ? "/demo" : "/dashboard"); router.refresh(); }
      catch (error) { setError(error instanceof Error ? error.message : "Demo is unavailable."); setBusy(false); }
    }}>{busy ? "Opening demo…" : label} <ArrowRight size={16} strokeWidth={1.5} /></button>
    {error && <p role="alert" className="pro-error">{error}</p>}
  </div>;
}

export function AccountForm({ mode, proIntent = false, onExistingAccount }: {
  mode: "login" | "signup";
  proIntent?: boolean;
  onExistingAccount: () => void;
}) {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError("");
    const form = new FormData(event.currentTarget);
    try {
      await accountRequest({ action: mode, email: form.get("email"), password: form.get("password") });
      router.push(proIntent ? "/settings?upgrade=1" : "/dashboard"); router.refresh();
    } catch (error) {
      if (error instanceof ExistingAccountError && mode === "signup") {
        setVisible(false);
        onExistingAccount();
      }
      setError(error instanceof Error ? error.message : "Unable to continue.");
      setBusy(false);
    }
  }
  return <form className="pro-form" onSubmit={submit}>
    <label>Email<input name="email" type="email" autoComplete="email" required placeholder="you@example.com" maxLength={254} /></label>
    <label>Password<span className="pro-password"><input key={mode} name="password" type={visible ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8} maxLength={128} required /><button type="button" aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label>
    {error && <p className="pro-error" role="alert">{error}</p>}
    <button className="pro-button" disabled={busy}>{busy ? "Please wait…" : mode === "signup" ? "Create free account" : "Sign in"}</button>
  </form>;
}

export function SettingsForm({ demo, configured, provider }: { demo: boolean; configured: boolean; provider?: string }) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  if (demo) return <div className="pro-key"><LockKeyhole size={18} strokeWidth={1.5} /><div><strong>Managed demo key</strong><p>{configured ? "Active and protected on server" : "Protected on server · local parser active"}</p></div></div>;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    const element = event.currentTarget;
    const fields = new FormData(element);
    const remove = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "remove";
    const key = remove ? "" : String(fields.get("key") ?? "").trim();
    if (!remove && !key) { setError("Enter a new key or choose Remove key."); setBusy(false); return; }
    try { await accountRequest({ action: "settings", provider: fields.get("provider"), key }); element.reset(); setMessage(remove ? "Provider key removed." : "Provider key saved."); router.refresh(); }
    catch (error) { setError(error instanceof Error ? error.message : "Could not save settings."); }
    finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="pro-form">
    <label>Provider<select name="provider" defaultValue={provider ?? "gemini"}><option value="gemini">Google Gemini</option><option value="openai">OpenAI</option></select></label>
    <label>API key<input name="key" type="password" autoComplete="off" maxLength={512} placeholder={configured ? "•••••••• · key saved" : "Enter your provider key"} /></label>
    <p className="pro-muted">Provider extraction requires Pro. Keys are encrypted and stored on the server.</p>
    <div className="pro-actions"><button className="pro-button" disabled={busy}>Save key</button>{configured && <button className="pro-button secondary" value="remove" disabled={busy}>Remove key</button>}</div>
    {message && <p role="status">{message}</p>}{error && <p role="alert" className="pro-error">{error}</p>}
  </form>;
}

export function SignOut() {
  const router = useRouter();
  const [error, setError] = useState("");
  return <><button className="pro-button secondary" onClick={async () => {
    setError("");
    try { await accountRequest({ action: "logout" }); router.push("/"); router.refresh(); }
    catch { setError("Could not sign out. Try again."); }
  }}>Sign out</button>{error && <p className="pro-error" role="alert">{error}</p>}</>;
}

export function UpgradeButton({ initiallyOpen = false, feature, card = false }: { initiallyOpen?: boolean; feature?: string; card?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  useEffect(() => {
    if (initiallyOpen && !dialog.current?.open) dialog.current?.showModal();
  }, [initiallyOpen]);
  return <>
    <button type="button" className={feature ? "pro-button secondary locked-action" + (card ? " template-trigger" : "") : "pro-button"} onClick={() => dialog.current?.showModal()}>
      {feature ? <><LockKeyhole size={15} /> {feature} <span>Pro</span></> : "Upgrade to Pro"}
    </button>
    <dialog ref={dialog} className="pro-dialog upgrade-dialog" aria-labelledby={title}>
      <header><h2 id={title}>Upgrade to Pro</h2><strong>{proPrice}</strong></header>
      {feature && <p>This feature requires Pro. Your workspace is on the Free plan.</p>}
      <ul className="my-4 grid list-disc gap-2 pl-5 text-sm">
        <li>Unlimited projects and custom templates</li>
        <li>AI brief extraction and document uploads</li>
        <li>Change approvals, hour estimates, and cost impact</li>
        <li>CSV exports and printable client sign-off</li>
      </ul>
      <p className="pro-muted">Checkout is currently unavailable. Try Pro in a separate Demo Account with sample projects.</p>
      <div className="pro-actions">
        <button type="button" className="pro-button secondary" onClick={() => dialog.current?.close()}>Close</button>
        <DemoButton label="Try Demo Account" />
      </div>
    </dialog>
  </>;
}
