import Link from "next/link";
import { SquareCheck } from "lucide-react";

export const metadata = { title: "Privacy policy | ScopeCheck" };

export default function Privacy() {
  return <div className="pro landing">
    <header className="landing-nav"><Link href="/" className="pro-brand"><SquareCheck size={20} strokeWidth={1.5} />ScopeCheck</Link><Link href="/">Back to home</Link></header>
    <main className="landing-section privacy-copy"><h1>Privacy policy</h1>
      <p>This page explains what ScopeCheck stores and what is shared when you use optional hosted features.</p>
      <section><h2>Projects and demo data</h2><p>ScopeCheck stores project notes, checklist items, hours, and project history in your browser. Separate browser profiles and devices have their own copies. Download a project export before clearing site data if you want to keep your work. The browser demo can be used without creating an account.</p></section>
      <section><h2>Accounts and sign-in</h2><p>For hosted accounts, the service stores your name, email address, a salted password hash, plan and any optional profile details you save. A sign-in cookie keeps you signed in. ScopeCheck uses its server-side credential for AI generation and tracks Free usage by account. You can update your profile or permanently delete your account from My profile. Account deletion removes the active account and AI usage record and clears account-scoped projects and notifications in the current browser when storage is available. Copies on other devices, downloaded files and hosting backups are managed separately.</p></section>
      <section><h2>Password recovery</h2><p>If email recovery is enabled, the transactional email provider receives your registered email address and the recovery message. Recovery codes are time-limited, and the server stores a keyed digest of the code. Your password is never included in recovery email.</p></section>
      <section><h2>AI and uploads</h2><p>Quick parse processes text locally. Choosing Generate with AI or Extract with AI sends notes to Google Gemini after masking recognizable email addresses, phone numbers and credential values. Requirements tied to masked details can be reviewed separately. Automated masking cannot identify every confidential detail. Provider terms govern how submitted text is handled. PDF extraction sends the selected file to the ScopeCheck server to read its text. Sending extracted text to an AI provider is a separate action.</p><p><a href="https://ai.google.dev/gemini-api/terms">Google Gemini API terms</a></p></section>
      <section><h2>Hosting and abuse prevention</h2><p>Hosting and account services may process request metadata to deliver the app, secure sign-in, and apply rate limits.</p></section>
    </main>
    <footer className="landing-section landing-footer"><Link href="/" className="pro-brand">ScopeCheck</Link><Link href="/#pricing">View plans</Link></footer>
  </div>;
}
