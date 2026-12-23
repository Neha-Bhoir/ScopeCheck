"use client";

import { useState, useEffect, useRef } from "react";
import { stageAt, stepTarget } from "../lib/story-scroll";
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
    const panel = section.lastElementChild as HTMLElement;
    let stride = 0;
    let lastWheel = -Infinity;
    let lastStep = -Infinity;
    let direction = 0;
    let accumulated = 0;
    function sync() {
      if (stride) select(stageAt(-section.getBoundingClientRect().top, stride));
    }
    const observer = new ResizeObserver(() => {
      stride = (section.offsetHeight - panel.offsetHeight) / 3;
      sync();
    });
    function wheel(event: WheelEvent) {
      if (!stride || !event.cancelable || event.ctrlKey || event.metaKey || event.shiftKey ||
          Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      const offset = -section.getBoundingClientRect().top;
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
      const sign = Math.sign(delta);
      const now = performance.now();
      const burst = now - lastWheel < 155 && now - lastStep < 520 && direction === sign;
      if (!burst) accumulated = 0;
      const target = stepTarget(offset, delta, stride);
      if (target === null && !(burst && Math.abs(offset - 3 * stride) < 1 && sign > 0) &&
          !(burst && Math.abs(offset) < 1 && sign < 0)) return;
      event.preventDefault();
      lastWheel = now;
      direction = sign;
      if (accumulated === Infinity) return;
      accumulated += Math.abs(delta);
      if (target !== null && accumulated >= 12) {
        lastStep = now;
        accumulated = Infinity;
        window.scrollBy({ top: target - offset, behavior: "instant" });
        sync();
      }
    }
    observer.observe(section);
    observer.observe(panel);
    window.addEventListener("scroll",sync,{passive:true});
    window.addEventListener("wheel",wheel,{passive:false});
    return ()=>{
      observer.disconnect();
      window.removeEventListener("scroll",sync);
      window.removeEventListener("wheel",wheel);
    };
  }, []);
  function choose(step: number) {
    select(step);
    const section = track.current!;
    const stride = (section.offsetHeight - (section.lastElementChild as HTMLElement).offsetHeight) / 3;
    if (stride > 0) window.scrollBy({ top: section.getBoundingClientRect().top + step * stride, behavior: "instant" });
  }
  const [,title,copy] = stages[index];
  return <section ref={track} className="sc-scrub" id="workflow">
    {stages.map(([name])=><span key={name} className="sc-stop" aria-hidden="true"/>)}
    <div className="sc-block sc-story">
    <div><p className="sc-label">Workflow · 0{index+1} / 04</p><h2>{title}</h2><p>{copy}</p>
      <div className="sc-steps" role="group" aria-label="Workflow stages">
        {stages.map(([label],i)=><button key={label} aria-pressed={index===i} onClick={()=>choose(i)}>{label}</button>)}
      </div>
      <button className="sc-next" onClick={()=>choose((index+1)%stages.length)}>{index===3?"Replay":"Next step"} <ArrowRight size={17}/></button>
    </div>
    <div className="sc-preview" data-stage={index} aria-live="polite">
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
