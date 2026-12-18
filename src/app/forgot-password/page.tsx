import Link from "next/link";
import { ArrowLeft, SquareCheck } from "lucide-react";

export default function ForgotPasswordPage() {
  return <main className="pro auth-shell">
    <section className="pro-card recovery-card">
      <Link className="pro-brand" href="/"><SquareCheck size={20} />ScopeCheck</Link>
      <h1>Forgot password?</h1>
      <p className="pro-muted">Email password recovery is not available yet. If you know your current password, you can change it in Account settings.</p>
      <Link href="/login" className="pro-button secondary"><ArrowLeft size={16} /> Back to sign in</Link>
    </section>
  </main>;
}
