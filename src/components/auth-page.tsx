"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, SquareCheck } from "lucide-react";
import { AccountForm, DemoButton } from "./account-controls";

export function AuthPage({ mode: initialMode, proIntent = false, accountDeleted = false, storageUnavailable = false, passwordReset = false }: { mode: "login" | "signup"; proIntent?: boolean; accountDeleted?: boolean; storageUnavailable?: boolean; passwordReset?: boolean }) {
  const [mode, setMode] = useState(initialMode);
  return <main className="pro auth-shell">
    <div className="auth-layout">
      <aside className="auth-visual">
        <div className="auth-visual-content">
          <h2>Keep every requirement in focus.</h2>
          <p>From the first client brief to the final delivery report.</p>
          <ul>{["Turn messy notes into a checklist", "Lock the agreed scope", "Track changes and delivery"].map((label) =>
            <li key={label}><Check size={17} aria-hidden="true" />{label}</li>)}</ul>
        </div>
      </aside>
      <section className="auth-panel">
        <header className="auth-header">
          <Link className="pro-brand" href="/"><SquareCheck size={21} strokeWidth={1.5} />ScopeCheck</Link>
          <Link href="/" className="auth-back"><ArrowLeft size={15} aria-hidden="true" /> Home</Link>
        </header>
        <div className="auth-card">
          {accountDeleted && <p role="status" className="profile-success">Your account was deleted.{storageUnavailable && " Browser storage could not be fully cleared. Clear this site's local data to remove remaining browser copies."}</p>}
          {passwordReset && <p role="status" className="profile-success">Password reset successfully.</p>}
          <h1>{mode === "login" ? "Welcome back" : "Create your account"}</h1>
          <p className="pro-muted">{mode === "login" ? "Sign in to continue to your project workspace." : proIntent ? "Create a Free account and explore Pro in Settings." : "Start with up to three projects and five AI checklist generations."}</p>
          <AccountForm mode={mode} passwordReset={passwordReset} proIntent={proIntent} onExistingAccount={() => setMode("login")} />
          {mode === "login" && <Link className="auth-forgot-link" href="/forgot-password">Forgot password?</Link>}
          {mode === "login" && <div className="auth-demo">
            <div className="auth-divider"><span>or explore the workspace</span></div>
            <DemoButton label="Sign in with demo account" fullWidth secondary />
          </div>}
          <p className="auth-switch">{mode === "login" ? "New to ScopeCheck? " : "Already have an account? "}{mode !== initialMode
            ? <button type="button" onClick={() => setMode(initialMode)}>Create an account</button>
            : <Link href={(mode === "login" ? "/signup" : "/login") + (proIntent ? "?plan=pro" : "")}>{mode === "login" ? "Create an account" : "Sign in"}</Link>}</p>
        </div>
        <footer className="auth-footer"><Link href="/privacy">Privacy policy</Link>{mode === "signup" && <> · <Link href="/terms">Terms &amp; Conditions</Link></>}</footer>
      </section>
    </div>
  </main>;
}
