"use client";

import { useState } from "react";
import Link from "next/link";
import { SquareCheck } from "lucide-react";
import { AccountForm, DemoButton } from "./account-controls";

export function AuthPage({ mode: initialMode, proIntent = false }: { mode: "login" | "signup"; proIntent?: boolean }) {
  const [mode, setMode] = useState(initialMode);
  return <main className="pro auth-shell"><section className="auth-card">
    <Link className="pro-brand" href="/"><SquareCheck size={20} strokeWidth={1.5} />ScopeCheck</Link>
    <h1>{mode === "login" ? "Sign in" : "Create your account"}</h1>
    <p className="pro-muted">{mode === "login" ? "Open your project workspace." : proIntent ? "Create a Free account and view Pro in Settings." : "Start on Free with up to three projects."}</p>
    <AccountForm mode={mode} proIntent={proIntent} onExistingAccount={() => setMode("login")} />
    {mode === "login" && <DemoButton label="Sign in with demo account" fullWidth />}
    <p className="pro-muted">{mode === "login" ? "New to ScopeCheck? " : "Already have an account? "}{mode !== initialMode
      ? <button type="button" onClick={() => setMode(initialMode)}>Create an account</button>
      : <Link href={(mode === "login" ? "/signup" : "/login") + (proIntent ? "?plan=pro" : "")}>{mode === "login" ? "Create an account" : "Sign in"}</Link>}</p>
  </section></main>;
}
