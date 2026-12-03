import Link from "next/link";
import { SquareCheck } from "lucide-react";

export const metadata = { title: "Privacy policy | ScopeCheck" };

export default function Privacy() {
  return <div className="pro landing">
    <header className="landing-nav"><Link href="/" className="pro-brand"><SquareCheck size={20} strokeWidth={1.5} />ScopeCheck</Link><Link href="/">Back to home</Link></header>
    <main className="landing-section privacy-copy"><h1>Privacy policy</h1>
      <p>This page explains what ScopeCheck stores and what is shared when you use optional hosted features.</p>
      <section><h2>Projects and demo data</h2><p>ScopeCheck stores project notes, checklist items, hours, and project history in your browser. Separate browser profiles and devices have their own copies. Download a project export before clearing site data if you want to keep your work. The browser demo can be used without creating an account.</p></section>
      <section><h2>Accounts and sign-in</h2><p>For hosted accounts, the service stores your email address, a password hash, and your plan. A sign-in cookie keeps you signed in. If you save a provider key, ScopeCheck stores it encrypted on the server and lets you remove it from Settings.</p></section>
      <section><h2>AI and uploads</h2><p>Quick parse processes text locally. When hosted extraction is enabled, the text you review and send is shared with the selected provider, Google Gemini or OpenAI. Remove client identifiers, credentials, and confidential information before sending. Provider terms govern how submitted text is handled. PDF extraction sends the selected file to the ScopeCheck server to read its text. Sending extracted text to an AI provider is a separate action.</p><p><a href="https://ai.google.dev/gemini-api/terms">Google Gemini API terms</a> · <a href="https://openai.com/policies/privacy-policy/">OpenAI privacy policy</a></p></section>
      <section><h2>Hosting and abuse prevention</h2><p>Hosting and account services may process request metadata to deliver the app, secure sign-in, and apply rate limits.</p></section>
    </main>
    <footer className="landing-section landing-footer"><Link href="/" className="pro-brand">ScopeCheck</Link><Link href="/#pricing">View plans</Link></footer>
  </div>;
}
