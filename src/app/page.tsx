import Image from "next/image";
import Link from "next/link";
import { Activity, ArrowUpRight, Check, ClipboardCheck, FileUp, History, LayoutGrid, LockKeyhole, SquareCheck } from "lucide-react";
import { proPrice } from "../lib/access";
import { DemoButton, UpgradeButton } from "../components/account-controls";
import { LandingMotion } from "../components/landing-motion";
import { LandingShowcase } from "../components/landing-showcase";

const features = [
  [FileUp, "AI extraction and document upload", "Turn pasted messages into editable requirements. Pro also supports brief uploads."],
  [LockKeyhole, "Baseline lock", "Keep a fixed record of the work you agreed to deliver."],
  [Activity, "Hours impact", "See estimated hours for the original scope and additions separately."],
  [LayoutGrid, "Pipeline board", "Follow projects from draft through delivery to wrap-up."],
  [History, "Audit timeline", "See when a change happened and why it was made."],
  [ClipboardCheck, "Client sign-off", "Print a delivery summary or export the scope as CSV."],
] as const;

const comparison = [
  ["Projects", "Up to 3", "Unlimited"],
  ["Local checklist, baseline and readiness", "Included", "Included"],
  ["Markdown and JSON export", "Included", "Included"],
  ["AI checklist generation", "5 per account", "Included"],
  ["Document upload", "—", "Included"],
  ["Built-in templates", "Preview only", "Create projects"],
  ["Custom templates and hour estimates", "—", "Included"],
  ["Change requests", "Read-only", "Create and review"],
  ["Audit history", "Read-only", "Included"],
  ["Scope health, impact and analytics", "—", "Included"],
  ["CSV export and printable client sign-off", "—", "Included"],
];

const questions = [
  ["Can I start from a WhatsApp message or an email?", "Yes. Paste the text into Original notes and generate a checklist with AI or the local parser. You can edit every item before locking the baseline."],
  ["What happens when requirements change after kickoff?", "Free accounts can track and drop original scope with a reason. Pro also lets you add, approve or defer new work while preserving the starting agreement."],
  ["Do I need an API key to use ScopeCheck?", "ScopeCheck manages AI access. Free includes five AI generations per account. Remove confidential details before generating with AI."],
  ["Can I test Pro before signing up?", "Yes. The demo includes sample projects at different stages. If hosted services are unavailable, the browser demo still lets you try the core workflow with the local parser."],
];

export default function Home() {
  return <div className="pro landing">
    <header className="landing-nav"><a href="#top" className="pro-brand"><SquareCheck size={20} strokeWidth={1.5} />ScopeCheck</a><nav aria-label="Main navigation"><a href="#features">Features</a><a href="#workflow">Workflow</a><a href="#pricing">Pricing</a></nav><div className="pro-actions"><Link href="/login">Sign in</Link><DemoButton /></div></header>
    <main id="top">
      <section className="landing-hero">
        <div><p className="landing-label"><Activity size={16} strokeWidth={1.5} /> Project scope and delivery</p><h1>Keep project scope clear from kickoff to sign-off</h1><p className="landing-lede">Turn the brief into a checklist, lock what was agreed, and track what changed before the client sees the final report.</p><div className="pro-actions"><DemoButton /><Link className="pro-button secondary" href="/signup">Create free account <ArrowUpRight size={16} strokeWidth={1.5} /></Link></div><p className="pro-muted">The demo includes all Pro features.</p></div>
        <div className="landing-visual landing-photo">
          <Image src="/images/scopecheck-workspace.webp" fill priority sizes="(max-width: 820px) 100vw, 50vw" alt="A project lead reviewing a printed checklist beside a laptop" />
          <LandingMotion />
          <div className="hero-vital hero-project"><span><Activity size={16} strokeWidth={1.5} /> Sample project · Mobile onboarding</span><div className="hero-project-row"><div><p>Original agreement</p><strong>30 hrs</strong></div><div><p>Added after kickoff</p><strong>+14 hrs</strong></div></div><div className="hero-meter" /><p>Baseline locked · 2 additions recorded</p></div>
        </div>
      </section>
      <section className="landing-section" id="workflow"><h2>From brief to sign-off</h2><p className="landing-section-intro">Explore how one brief becomes an agreement you can track and a delivery report you can share.</p><LandingShowcase /></section>
      <section className="landing-section" id="features"><h2>What you can track</h2><div className="landing-features" data-reveal>{features.map(([Icon, title, description]) => <article className="pro-card" key={title}><Icon size={18} strokeWidth={1.5} /><h3>{title}</h3><p>{description}</p></article>)}</div></section>
      <section className="landing-section" id="pricing"><h2>Free and Pro</h2><p className="landing-section-intro">Start with the essentials. Upgrade when you need to estimate changes and prepare client handoffs.</p>
        <div className="landing-pricing" data-reveal>
          <article className="pro-card plan-card"><p className="plan-eyebrow">For your first projects</p><h3>Free</h3><p>Turn a rough brief into a checklist and track the original agreement.</p><ul>{["Up to 3 projects", "Local and manual checklists", "5 AI checklist generations", "Baseline lock and readiness tracking", "Markdown and JSON exports"].map(feature => <li key={feature}><Check size={16} />{feature}</li>)}</ul><Link className="pro-button secondary" href="/signup">Create free account</Link><Link className="landing-text-link" href="/signup">Try a free account here</Link></article>
          <article className="pro-card plan-card plan-pro"><p className="plan-eyebrow">For ongoing client work</p><h3>Pro · {proPrice}</h3><p>See how changes affect delivery and prepare a clear record for sign-off.</p><ul>{["Unlimited projects", "AI extraction and document uploads", "Custom templates and change approvals", "Scope health, hours impact and analytics", "CSV and printable client sign-off"].map(feature => <li key={feature}><Check size={16} />{feature}</li>)}</ul><UpgradeButton /><DemoButton inline label="Try the Pro demo account" /></article>
        </div>
        <details className="landing-comparison"><summary>Compare all plan features</summary><div><table><thead><tr><th scope="col">Feature</th><th scope="col">Free</th><th scope="col">Pro</th></tr></thead><tbody>{comparison.map(([label, free, pro]) => <tr key={label}><th scope="row">{label}</th><td>{free}</td><td>{pro}</td></tr>)}</tbody></table></div></details>
      </section>
      <section className="landing-section" id="faq"><h2>Common questions</h2><div className="landing-faq">{questions.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div></section>
    </main><footer className="landing-section landing-footer"><div><a href="#top" className="pro-brand"><SquareCheck size={20} strokeWidth={1.5} />ScopeCheck</a><p className="pro-muted">Track the agreement, the changes, and what shipped.</p></div><nav aria-label="Footer"><a href="#features">Features</a><a href="#pricing">Plans</a><Link href="/privacy">Privacy policy</Link><Link href="/login">Sign in</Link></nav></footer>
  </div>;
}
