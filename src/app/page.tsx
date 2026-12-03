import Image from "next/image";
import Link from "next/link";
import { Activity, ArrowUpRight, ClipboardCheck, FileUp, History, LayoutGrid, LockKeyhole, SquareCheck } from "lucide-react";
import { DemoButton } from "../components/account-controls";
import { LandingMotion } from "../components/landing-motion";

const features = [
  [FileUp, "Document upload and AI extraction", "Turn a brief into editable requirements, with a local parser available."],
  [LockKeyhole, "Baseline lock", "Keep a fixed record of the work you agreed to deliver."],
  [Activity, "Hours impact", "See estimated hours for the original scope and additions separately."],
  [LayoutGrid, "Pipeline board", "Follow projects from draft through delivery to wrap-up."],
  [History, "Audit timeline", "See when a change happened and why it was made."],
  [ClipboardCheck, "Client sign-off", "Print a delivery summary or export the scope as CSV."],
] as const;

export default function Home() {
  return <div className="pro landing">
    <header className="landing-nav"><a href="#top" className="pro-brand"><SquareCheck size={20} strokeWidth={1.5} />ScopeCheck</a><nav aria-label="Main navigation"><a href="#features">Features</a><a href="#workflow">Workflow</a><a href="#pricing">Pricing</a></nav><div className="pro-actions"><Link href="/login">Sign in</Link><DemoButton /></div></header>
    <main id="top">
      <section className="landing-hero">
        <div><p className="landing-label"><Activity size={16} strokeWidth={1.5} /> Project scope and delivery</p><h1>Keep project scope clear from kickoff to sign-off</h1><p className="landing-lede">Turn the brief into a checklist, lock what was agreed, and track what changed before the client sees the final report.</p><div className="pro-actions"><DemoButton /><Link className="pro-button secondary" href="/signup">Create free account <ArrowUpRight size={16} strokeWidth={1.5} /></Link></div><p className="pro-muted">The demo includes all Pro features.</p></div>
        <div className="landing-visual"><LandingMotion /><div className="hero-vital"><span><Activity size={16} strokeWidth={1.5} /> Scope health</span><strong>84<span> / 100</span></strong><div className="hero-meter"/><p>14 hrs added after baseline</p></div></div>
      </section>
      <section className="landing-section" id="workflow"><h2>From brief to sign-off</h2><div className="landing-workflow" data-reveal>
        {[["Paste or upload a brief", "Review editable requirements against the original notes.", "brief"], ["Lock the baseline", "Confirm agreed requirements and their estimated hours.", "health"], ["Track scope changes", "Log additions and keep reasons for anything dropped.", "health"], ["Export client sign-off", "Show delivered, missed, and dropped work at wrap-up.", "signoff"]].map(([title, description, image]) => <article className="pro-card" key={title}><Image src={`/images/${image}.svg`} width={400} height={208} alt="" /><h3>{title}</h3><p>{description}</p></article>)}
      </div></section>
      <section className="landing-section" id="features"><h2>What you can track</h2><div className="landing-features" data-reveal>{features.map(([Icon, title, description]) => <article className="pro-card" key={title}><Icon size={18} strokeWidth={1.5} /><h3>{title}</h3><p>{description}</p></article>)}</div></section>
      <section className="landing-section" id="pricing"><h2>Free and Pro</h2><div className="landing-pricing" data-reveal><article className="pro-card"><h3>Free</h3><p>Up to three projects</p><ul><li>Local checklist parser</li><li>Baseline, readiness, and change tracking</li><li>Markdown and JSON exports</li></ul><Link className="pro-button secondary" href="/signup">Create free account</Link></article><article className="pro-card"><h3>Pro</h3><p>Unlimited projects</p><ul><li>AI extraction and document upload</li><li>Pipeline, hours impact, and audit history</li><li>CSV and printable client sign-off</li></ul><DemoButton label="Try Pro in the demo" /></article></div></section>
    </main><footer className="landing-section pro-muted">ScopeCheck</footer>
  </div>;
}
