import type { CSSProperties } from "react";
import Image from "next/image";
import { PlanCards } from "../components/plan-cards";
import Link from "next/link";
import { ArrowDown, ArrowUpRight, Check, Gem, Layers } from "lucide-react";
import { PublicFooter, PublicHeader } from "../components/public-shell";
import { Questions } from "../components/landing-questions";
import { LandingScroll } from "../components/landing-scroll";
import { LandingMotion } from "../components/landing-motion";
import { LandingExamples } from "../components/landing-examples";
import { LandingShowcase } from "../components/landing-showcase";
import { proPrice } from "../lib/access";

function Actions() {
  return <div className="sc-actions"><Link className="sc-primary" prefetch={true} href="/signup">Register free <ArrowUpRight size={19}/></Link><Link prefetch={true} href="/login">Sign in</Link></div>;
}

export default function Home() {
  return <div className="sc-site">
    {/* Run before the browser restores a saved position or resolves a fragment. */}
    <script dangerouslySetInnerHTML={{ __html: `
      if (performance.getEntriesByType("navigation")[0]?.type === "reload") {
        const previous = history.scrollRestoration;
        history.scrollRestoration = "manual";
        if (location.hash) history.replaceState(history.state, "", location.pathname + location.search);
        window.scrollTo({top: 0, behavior: "instant"});
        window.addEventListener("pageshow", () => {
          requestAnimationFrame(() => {
            window.scrollTo({top: 0, behavior: "instant"});
            history.scrollRestoration = previous;
          });
        }, {once: true});
      }
    ` }}/>
    <PublicHeader/>
    <main>
      <LandingScroll/>
      <section className="sc-hero">
        <div className="sc-intro">
          <p className="sc-label"><span/> For agencies, freelancers, and product teams</p>
          <h1><span>Know what</span> <em>changed.</em></h1>
          <p>Turn scattered client messages into an editable checklist, lock the agreed baseline before kickoff, and track every extra request before final sign-off.</p>
          <Actions/>
        </div>
        <LandingMotion home/>
        <a className="sc-scroll" href="#preview"><ArrowDown size={17}/> Scroll to explore</a>
      </section>
      <section id="preview" className="sc-block sc-product-preview">
        <p className="sc-label">Product preview</p>
        <h2>See the workspace before you sign in.</h2>
        <p className="sc-preview-intro">Track original deliverables, post-lock scope additions, hours impact, and delivery readiness from one calm workspace.</p>
        <figure className="sc-preview-frame">
          <Image
            src="/images/scopecheck-demo-preview.jpg"
            width={1440}
            height={960}
            priority
            sizes="(max-width: 740px) 91vw, 1120px"
            alt="ScopeCheck workspace showing sidebar navigation, scope health score, original baseline vs added work, and active scope impact for Juniper Goods Shopify Checkout"
          />
        </figure>
      </section>
      <LandingShowcase/>
      <LandingExamples/>
      <section id="pricing" className="sc-block">
        <p className="sc-label">Pricing</p><h2>Choose your plan.</h2>
        <PlanCards>
          {[
            {name:"Free", price:"₹0", features:["3 projects", "5 AI drafts per account", "Manual checklists and baseline lock", "Readiness tracking", "Markdown and JSON exports"]},
            {name:"Pro", price:proPrice, features:["Unlimited projects", "AI drafting and document import", "Built-in and custom templates", "Change approvals, hours and cost impact", "CSV and printable client sign-off"]},
          ].map(({name,price,features})=><article key={name}>
            <div className="sc-plan-heading">
              <h3><span>{name === "Pro" ? <Gem size={21}/> : <Layers size={21}/>}</span>{name}</h3>
              <strong>{price}</strong>
            </div>
            <p>{name === "Free" ? "Define and track your first projects." : "Per month · 30 days of Pro access."}</p>
            <ul>{features.map((feature, index) =>
              <li key={feature} style={{"--order": index} as CSSProperties}>
                <Check size={16} aria-hidden="true"/>{feature}
              </li>)}</ul>
            {name==="Free" ? <Link className="sc-primary" prefetch={true} href="/signup">Register free <ArrowUpRight size={18}/></Link> : <Link className="sc-primary" href="/signup?plan=pro">Start 7-day free trial <ArrowUpRight size={18}/></Link>}
          </article>)}
        </PlanCards>
      </section>
      <Questions/>
      <section className="sc-end"><h2>Ready to start?</h2><Actions/></section>
    </main><PublicFooter/>
  </div>;
}
