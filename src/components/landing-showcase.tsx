"use client";

import Image from "next/image";
import { useState } from "react";
import { ArrowRight, CheckCircle2, Clock3, FileText, LockKeyhole } from "lucide-react";

const stages = [
  { label: "Brief to checklist", icon: FileText, image: "brief", heading: "Start with the message you already have", detail: "Paste an email or WhatsApp brief. Review the suggested items beside the original notes, clarify vague requests, and keep only what belongs in scope.", example: "“Can we add a login and a contact form with name and email?” becomes two editable requirements." },
  { label: "Baseline lock", icon: LockKeyhole, image: "health", heading: "Save what the client agreed to", detail: "Set priorities and estimated hours before locking the baseline. Later changes are tracked separately, so the starting agreement stays easy to find.", example: "A 30-hour baseline stays visible even after a client asks for two more deliverables." },
  { label: "Track changes", icon: Clock3, image: "health", heading: "See what late requests cost", detail: "Log additions with estimated hours and reasons. Track progress and unresolved risks, and see the history of dropped work.", example: "A new verification step and extra language support add 14 hours to the onboarding project." },
  { label: "Client sign-off", icon: CheckCircle2, image: "signoff", heading: "Wrap up with a clear delivery record", detail: "Review open work before confirming. Use the final report to explain what shipped, what was missed, and what was dropped.", example: "Print a client sign-off or download a CSV for the handoff." },
];

export function LandingShowcase() {
  const [selected, setSelected] = useState(0);
  const step = stages[selected];
  return <div className="landing-showcase" data-reveal>
    <div className="showcase-controls" role="group" aria-label="Workflow stages">
      {stages.map(({ label, icon: Icon }, index) => <button type="button" key={label} aria-pressed={selected === index} aria-controls="workflow-detail" onClick={() => setSelected(index)}><Icon size={18} strokeWidth={1.5} />{label}</button>)}
    </div>
    <article className="showcase-detail" id="workflow-detail" aria-live="polite">
      <div><h3>{step.heading}</h3><p>{step.detail}</p><p className="showcase-example">{step.example}</p><button type="button" className="landing-text-link" onClick={() => setSelected((selected + 1) % stages.length)}>{selected === stages.length - 1 ? "Back to the brief" : "Next step"} <ArrowRight size={16} /></button></div>
      <Image src={`/images/${step.image}.svg`} width={400} height={208} alt={`ScopeCheck preview for ${step.label.toLowerCase()}`} />
    </article>
  </div>;
}
