"use client";

import Link from "next/link";
import { rememberRecoveryEmail } from "../lib/account-storage";
import { useRouter } from "next/navigation";
import { ArrowLeft, Mail, KeyRound, ShieldCheck } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

type Step = "request" | "verify" | "reset";

export function PasswordResetForm({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("request");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [resendAt, setResendAt] = useState(0);

  useEffect(() => {
    if (!resendAt) return;
    const tick = () => setSeconds(Math.max(0, Math.ceil((resendAt - Date.now()) / 1000)));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [resendAt]);

  async function send(action: Step) {
    if (busy || !enabled) return;
    if (action === "reset" && password !== confirmation) {
      setError("New passwords do not match.");
      return;
    }
    setBusy(true); setError(""); setMessage("");
    try {
      const data = action === "request" ? { action, email }
        : action === "verify" ? { action, email, code }
        : { action, email, password, confirmation };
      const response = await fetch("/api/account/password-reset", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.ok) throw Error(typeof result?.error === "string" ? result.error : "Password recovery is temporarily unavailable.");
      if (action === "request") {
        setStep("verify"); setCode("");
        setMessage("If this email is eligible, a reset code will arrive shortly. Check your inbox and spam folder.");
        setResendAt(Date.now() + 60_000);
        setSeconds(60);
      } else if (action === "verify") {
        setCode(""); setStep("reset");
      } else {
        setPassword(""); setConfirmation("");
        try { rememberRecoveryEmail(window.sessionStorage, email); } catch { /* Storage access may be blocked. */ }
        router.replace("/login?reset=1"); router.refresh();
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "Please try again.");
    } finally { setBusy(false); }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(step);
  }

  function startOver() {
    setStep("request"); setCode(""); setPassword(""); setConfirmation(""); setError(""); setMessage("");
  }

  if (!enabled) return <>
    <h1>Forgot password?</h1>
    <p className="pro-muted">Email password recovery is currently unavailable. If you know your current password, you can change it in Account settings.</p>
    <Link href="/login" className="pro-button secondary"><ArrowLeft size={16} /> Back to sign in</Link>
  </>;

  return <>
    <div className="recovery-steps" aria-label="Recovery progress">
      {[{ label: "Email", value: "request" }, { label: "Verify", value: "verify" }, { label: "New password", value: "reset" }].map((item) =>
        <span key={item.value} aria-current={step === item.value ? "step" : undefined}>{item.label}</span>)}
    </div>
    {step === "request" && <><h1>Reset your password</h1><p className="pro-muted">Enter your registered email to receive a six-digit recovery code.</p></>}
    {step === "verify" && <><h1>Check your email</h1><p className="pro-muted break-all">Enter the code for {email}. Codes expire after 10 minutes.</p></>}
    {step === "reset" && <><h1>Create a new password</h1><p className="pro-muted">Choose a new password and confirm it below.</p></>}
    <form className="pro-form" onSubmit={submit}>
      {step === "request" && <label>Email address<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" maxLength={254} required /></label>}
      {step === "verify" && <label>Verification code<input className="recovery-code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} required placeholder="000000" /></label>}
      {step === "reset" && <>
        <label>New password<input type="password" autoComplete="new-password" minLength={8} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} required /><small className="pro-muted">At least 8 characters.</small></label>
        <label>Confirm new password<input type="password" autoComplete="new-password" minLength={8} maxLength={128} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required /></label>
      </>}
      {step !== "reset" && <small className="pro-muted">Up to three code sends, followed by a 24-hour wait. Three incorrect codes also pause recovery for 24 hours.</small>}
      {message && <p className="pro-muted" role="status">{message}</p>}
      {error && <p role="alert" className="pro-error">{error}</p>}
      <button type="submit" className="pro-button" disabled={busy || (step === "verify" && code.length !== 6)}>
        {step === "request" ? <Mail size={16} /> : step === "verify" ? <ShieldCheck size={16} /> : <KeyRound size={16} />}
        {busy ? "Please wait…" : step === "request" ? "Send code" : step === "verify" ? "Verify code" : "Reset password"}
      </button>
    </form>
    {step === "verify" && <button type="button" disabled={busy || seconds > 0} className="pro-button secondary" onClick={() => void send("request")}>
      {seconds > 0 ? `Resend code in ${seconds}s` : "Resend code"}
    </button>}
    {step !== "request" && <button type="button" className="recovery-back" disabled={busy} onClick={startOver}><ArrowLeft size={15} /> Start over</button>}
    <Link href="/login" className="recovery-back"><ArrowLeft size={15} /> Back to sign in</Link>
  </>;
}
