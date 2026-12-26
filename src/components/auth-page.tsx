"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, SquareCheck } from "lucide-react";
import { AccountForm, DemoButton } from "./account-controls";

const Artwork = dynamic(() => import("./landing-motion").then(module => module.LandingMotion), { ssr: false });

function AccountArtwork() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const desktop = matchMedia("(min-width: 821px)");
    const update = () => setVisible(desktop.matches);
    update();
    desktop.addEventListener("change", update);
    return () => desktop.removeEventListener("change", update);
  }, []);
  return <aside className="auth-visual" aria-hidden="true">
    <div className="auth-art">{visible && <Artwork/>}</div>
    <h2>Know what<br/><em>changed.</em></h2>
    <p>From the first brief to final sign-off.</p>
  </aside>;
}

export function AuthPage({ mode: initialMode, proIntent = false, accountDeleted = false, storageUnavailable = false, passwordReset = false }: { mode: "login" | "signup"; proIntent?: boolean; accountDeleted?: boolean; storageUnavailable?: boolean; passwordReset?: boolean }) {
  const [mode, setMode] = useState(initialMode);
  return <main className="pro auth-shell">
    <div className="auth-layout">
      <AccountArtwork/>
      <section className="auth-panel">
        <header className="auth-header">
          <Link className="pro-brand" href="/"><SquareCheck size={21} strokeWidth={1.5} />ScopeCheck</Link>
          <Link href="/" className="auth-back"><ArrowLeft size={15} aria-hidden="true" /> Home</Link>
        </header>
        <div className="auth-card">
          {accountDeleted && <p role="status" className="profile-success">Your account was deleted.{storageUnavailable && " Browser storage could not be fully cleared. Clear this site's local data to remove remaining browser copies."}</p>}
          {passwordReset && <p role="status" className="profile-success">Password reset successfully.</p>}
          <h1>{mode === "login" ? "Welcome back" : "Create your account"}</h1>
          <p className="pro-muted">{proIntent ? "Continue to your 7-day Pro trial. No auto-renewal." : mode === "login" ? "Sign in to your workspace." : "Start free with 3 projects and 5 AI drafts."}</p>
          <AccountForm mode={mode} passwordReset={passwordReset} proIntent={proIntent} onExistingAccount={() => setMode("login")} />
          {mode === "login" && <div className="flex flex-wrap justify-between gap-3"><Link className="auth-forgot-link" href="/admin">Admin sign in</Link><Link className="auth-forgot-link" href="/forgot-password">Forgot password?</Link></div>}
          {mode === "login" && <div className="auth-demo">
            <div className="auth-divider"><span>or</span></div>
            <DemoButton label="Sign in with demo account" fullWidth secondary />
          </div>}
          <p className="auth-switch">{mode === "login" ? "New to ScopeCheck? " : "Already have an account? "}{mode !== initialMode
            ? <button type="button" onClick={() => setMode(initialMode)}>Create an account</button>
            : <Link prefetch={true} href={(mode === "login" ? "/signup" : "/login") + (proIntent ? "?plan=pro" : "")}>{mode === "login" ? "Create an account" : "Sign in"}</Link>}</p>
        </div>
        <footer className="auth-footer"><Link href="/privacy">Privacy policy</Link>{mode === "signup" && <> · <Link href="/terms">Terms &amp; Conditions</Link></>}</footer>
      </section>
    </div>
  </main>;
}
