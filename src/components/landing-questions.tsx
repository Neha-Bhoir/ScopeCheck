"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Plus } from "lucide-react";

const questions = [
  ["Can I start with a WhatsApp message?", "Yes. Paste a chat or email into Original notes. Review the draft, edit priorities and add anything missing before locking the baseline."],
  ["What happens if the client adds work?", "On Pro, record the request separately with a reason and estimated hours. Approve it or defer it to phase two. The original checklist stays intact."],
  ["What’s included for free?", "Create up to three projects and use five successful AI drafts per account. You can keep building checklists manually, tracking progress and exporting Markdown or JSON."],
  ["Where are my projects saved?", "Free and Pro projects sync across devices. Wait for Saved before switching devices or clearing site data. Demo projects stay in this browser."],
  ["Can I share a delivery report?", "At wrap-up, review open items and copy a Markdown summary or download JSON. Pro also includes CSV and a printable client sign-off."],
];

export function Questions() {
  const [active, setActive] = useState<number | null>(null);
  return <section className="sc-block sc-questions" id="faq">
    <div><p className="sc-label">FAQ</p><h2>Frequently asked questions</h2>
      <Link href="/contact" className="sc-next">Contact us <ArrowUpRight size={17}/></Link>
    </div>
    <div>{questions.map(([question, answer], index) => {
      const open = active === index;
      const id = "faq-answer-" + index;
      return <div className="sc-question" key={question}>
        <h3>
          <button type="button" aria-expanded={open} aria-controls={id}
            onClick={() => setActive(current => current === index ? null : index)}>
            {question}<Plus aria-hidden="true" size={20}/>
          </button>
        </h3>
        <div id={id} className="sc-answer" inert={!open}>
          <div><p>{answer}</p></div>
        </div>
      </div>;
    })}</div>
  </section>;
}
