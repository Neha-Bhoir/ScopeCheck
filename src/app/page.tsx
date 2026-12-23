import Link from "next/link";
import { ArrowDown, ArrowUpRight, Check, Gem, Plus } from "lucide-react";
import { PublicFooter, PublicHeader } from "../components/public-shell";
import { LandingScroll } from "../components/landing-scroll";
import { LandingMotion } from "../components/landing-motion";
import { LandingExamples } from "../components/landing-examples";
import { LandingShowcase } from "../components/landing-showcase";
import { proPrice } from "../lib/access";

const questions = [
  ["Can I start with a WhatsApp message?", "Yes. Paste a chat or email into Original notes. Review the draft, edit priorities and add anything missing before locking the baseline."],
  ["What happens if the client adds work?", "On Pro, record the request separately with a reason and estimated hours. Approve it or defer it to phase two. The original checklist stays intact."],
  ["What’s included for free?", "Create up to three projects and use five successful AI drafts per account. You can keep building checklists manually, tracking progress and exporting Markdown or JSON."],
  ["Where are my projects saved?", "Projects stay in this browser on this device. Signing in on another device won’t transfer them. Export a copy before clearing site data."],
  ["Can I share a delivery report?", "At wrap-up, review open items and copy a Markdown summary or download JSON. Pro also includes CSV and a printable client sign-off."],
];

function Questions() {
  return <section className="sc-block sc-questions" id="faq">
    <div><p className="sc-label">FAQ</p><h2>Frequently asked questions</h2>
      <Link href="/contact" className="sc-next">Contact us <ArrowUpRight size={17}/></Link>
    </div>
    <div>{questions.map(([question, answer])=>
      <details key={question} name="faq">
        <summary>{question}<Plus aria-hidden="true" size={20}/></summary>
        <p>{answer}</p>
      </details>)}</div>
  </section>;
}

function Actions() {
  return <div className="sc-actions"><Link className="sc-primary" href="/signup">Register free <ArrowUpRight size={19}/></Link><Link href="/login">Sign in</Link></div>;
}

export default function Home() {
  return <div className="sc-site"><PublicHeader/>
    <main>
      <LandingScroll/>
      <section className="sc-hero">
        <div className="sc-intro">
          <p className="sc-label"><span/> Project scope management</p>
          <h1><span>Know what</span> <em>changed.</em></h1>
          <p>Turn client messages into a checklist. Lock the scope. Track every extra request.</p>
          <Actions/>
        </div>
        <LandingMotion/>
        <a className="sc-scroll" href="#workflow"><ArrowDown size={17}/> Scroll to explore</a>
      </section>
      <LandingShowcase/>
      <LandingExamples/>
      <section id="pricing" className="sc-block">
        <p className="sc-label">Pricing</p><h2>Choose your plan.</h2>
        <div className="sc-plans">
          {[
            {name:"Free", price:"₹0", features:["3 projects", "5 AI drafts per account", "Manual checklists and baseline lock", "Readiness tracking", "Markdown and JSON exports"]},
            {name:"Pro", price:proPrice, features:["Unlimited projects", "AI drafting and document import", "Built-in and custom templates", "Change approvals, hours and cost impact", "CSV and printable client sign-off"]},
          ].map(({name,price,features})=><article key={name}>
            <h3>{name==="Pro" && <Gem size={22}/>}{name}</h3>
            <strong>{price}</strong>
            <ul>{features.map(feature=><li key={feature}><Check size={17}/>{feature}</li>)}</ul>
            {name==="Free" ? <Link className="sc-primary" href="/signup">Register free <ArrowUpRight size={18}/></Link> : <p>Checkout is currently unavailable.</p>}
          </article>)}
        </div>
      </section>
      <Questions/>
      <section className="sc-end"><h2>Ready to start?</h2><Actions/></section>
    </main><PublicFooter/>
  </div>;
}
