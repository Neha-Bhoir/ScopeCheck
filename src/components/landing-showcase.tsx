"use client";

import { useStory } from "./landing-scroll";
import { Check, LockKeyhole, ArrowRight, MessageSquareText, PanelsTopLeft, Circle, Moon } from "lucide-react";

const stages = [
  ["Draft","Start with a message.","Turn a client brief into editable tasks. Check the wording before you commit."],
  ["Lock","Agree on the baseline.","Lock the three agreed items. The original scope stays visible as the project evolves."],
  ["Change","See the extra work.","A new request adds four hours. Keep it separate from the work you promised."],
  ["Delivery","Show what shipped.","Three tasks done, one still open. Review outstanding work before sharing the sign-off report."],
];

export function LandingShowcase(){
  const { track, index, choose } = useStory(stages.length);
  const [,title,copy] = stages[index];
  return <section ref={track} className="sc-scrub" id="workflow" data-story={stages.length}>
    <div className="sc-block sc-story">
    <div><p className="sc-label">Workflow · 0{index+1} / 04</p><h2 key={title}>{title}</h2><p>{copy}</p>
      <div className="sc-steps" role="group" aria-label="Workflow stages">
        {stages.map(([label],i)=><button key={label} aria-pressed={index===i} onClick={()=>choose(i)}>{label}</button>)}
      </div>
      <button className="sc-next" onClick={()=>choose((index+1)%stages.length)}>{index===3?"Replay":"Next step"} <ArrowRight size={17}/></button>
    </div>
    <article className="sc-preview" aria-label="Sample project" aria-live="polite">
      <div className="sc-card-top">
        <PanelsTopLeft size={18}/> Client website
        <span className="sc-stage">{stages[index][0]}</span>
      </div>
      <div className="sc-brief" key={index < 2 ? "brief" : "change"}>
        <div className="sc-caption"><MessageSquareText size={14}/>{index < 2 ? "Client brief" : "Client follow-up"}</div>
        <blockquote>{index < 2 ? "“We need a homepage, login and contact form.”" : "“Could we add dark mode too?”"}</blockquote>
      </div>
      <div className="sc-task-list">
        <div className="sc-caption">
          {index > 0 && <LockKeyhole size={13}/>}
          {index > 0 ? "Original scope" : "Draft checklist"}
          <span>03</span>
        </div>
        <ul>
          {["Homepage","Login","Contact form"].map(task=>
            <li key={task}>
              {index === 3 ? <Check size={16}/> : <Circle size={15}/>}
              {task}<span>{index === 3 ? "Done" : index ? "Open" : "Draft"}</span>
            </li>)}
          {index >= 2 && <li className="sc-addition"><Moon size={15}/> Dark mode <span>Added · +4 h</span></li>}
        </ul>
      </div>
      <div className="sc-completion">
        <span>{["Review before locking", "Baseline locked", "1 change request", "3 of 4 complete"][index]}</span>
        {index === 3 && <strong>75% ready</strong>}
        <div className="sc-segments" aria-hidden="true">
          {[0,1,2,3].map(i=><i key={i} data-on={index === 3 ? i < 3 : i <= index}/>)}
        </div>
      </div>
    </article>
  </div></section>;
}
