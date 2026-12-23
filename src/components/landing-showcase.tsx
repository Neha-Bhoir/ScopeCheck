"use client";

import { useState, useEffect, useRef } from "react";
import { Check, LockKeyhole, Plus, ArrowRight, MessageCircle } from "lucide-react";

const stages = [
  ["Draft","Start with a message.","Turn a client brief into editable tasks. Check the wording before you commit."],
  ["Lock","Agree on the baseline.","Lock the three agreed items. The original scope stays visible as the project evolves."],
  ["Change","See the extra work.","A new request adds four hours. Keep it separate from the work you promised."],
  ["Delivery","Show what shipped.","Three tasks done, one still open. Review outstanding work before sharing the sign-off report."],
];

export function LandingShowcase(){
  const [index,select] = useState(0);
  const track = useRef<HTMLElement>(null);
  useEffect(() => {
    const section = track.current!;
    function sync() {
      const distance = section.offsetHeight - (section.firstElementChild as HTMLElement).offsetHeight;
      if (distance <= 0) return;
      const offset = -section.getBoundingClientRect().top;
      select(Math.min(stages.length - 1, Math.max(0, Math.floor(offset * stages.length / distance))));
    }
    const observer = new ResizeObserver(sync);
    observer.observe(section);
    window.addEventListener("scroll",sync,{passive:true});
    return ()=>{
      observer.disconnect();
      window.removeEventListener("scroll",sync);
    };
  }, []);
  function choose(step: number) {
    select(step);
    const section = track.current!;
    const distance = section.offsetHeight - (section.firstElementChild as HTMLElement).offsetHeight;
    if (distance <= 0) return;
    // Keep the sticky preview in place and align scrolling with the selected stage.
    const target = (step + 0.5) * distance / stages.length;
    window.scrollBy({ top: section.getBoundingClientRect().top + target, behavior: "instant" });
  }
  const [,title,copy] = stages[index];
  return <section ref={track} className="sc-scrub" id="workflow"><div className="sc-block sc-story">
    <div><p className="sc-label">Workflow</p><h2>{title}</h2><p>{copy}</p>
      <div className="sc-steps" role="group" aria-label="Workflow stages">
        {stages.map(([label],i)=><button key={label} aria-pressed={index===i} onClick={()=>choose(i)}>{label}</button>)}
      </div>
      <button className="sc-next" onClick={()=>choose((index+1)%stages.length)}>{index===3?"Replay":"Next step"} <ArrowRight size={17}/></button>
    </div>
    <div className="sc-preview" aria-live="polite">
      <div className="sc-note" key={index}><MessageCircle size={17}/>{index<2?"We need a homepage, login and contact form.":"Could we add dark mode too?"}</div>
      <div className="sc-sheet" data-locked={index>0}>
        <strong>{index>0 && <LockKeyhole size={15}/>}{index>0?"Original scope":"Draft checklist"}</strong>
        {["Homepage","Login","Contact form"].map(task=><div key={task}><i>{index===3 && <Check size={15}/>}</i>{task}</div>)}
      </div>
      {index>=2 && <div className="sc-extra"><Plus size={16}/>Dark mode <span>Added · +4 h</span></div>}
      {index===3 && <div className="sc-ready"><progress value={75} max={100} aria-label="Readiness"/>75% ready</div>}
      <small>Sample project · Your projects stay in this browser.</small>
    </div>
  </div></section>;
}
