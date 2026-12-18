import Link from "next/link";
import { SquareCheck } from "lucide-react";
import { connection } from "next/server";
import { PasswordResetForm } from "../../components/password-reset-form";
import { passwordResetConfig } from "../../lib/server/password-reset-mail";

export default async function ForgotPasswordPage() {
  await connection();
  return <main className="pro auth-shell">
    <section className="pro-card recovery-card">
      <Link className="pro-brand" href="/"><SquareCheck size={20} />ScopeCheck</Link>
      <PasswordResetForm enabled={Boolean(passwordResetConfig())} />
    </section>
  </main>;
}
