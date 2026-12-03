import Link from "next/link";
import { SquareCheck } from "lucide-react";
import { AccountForm, DemoButton } from "./account-controls";

export function AuthPage({ mode }: { mode: "login" | "signup" }) {
  return <main className="pro auth-shell"><section className="auth-card">
    <Link className="pro-brand" href="/"><SquareCheck size={20} strokeWidth={1.5} />ScopeCheck</Link>
    <h1>{mode === "login" ? "Sign in" : "Create your account"}</h1>
    <p className="pro-muted">{mode === "login" ? "Open your project workspace." : "Start on Free with up to three projects."}</p>
    <AccountForm mode={mode} />
    {mode === "login" && <DemoButton label="Sign in with demo account" />}
    <p className="pro-muted">{mode === "login" ? "New to ScopeCheck? " : "Already have an account? "}<Link href={mode === "login" ? "/signup" : "/login"}>{mode === "login" ? "Create an account" : "Sign in"}</Link></p>
  </section></main>;
}
