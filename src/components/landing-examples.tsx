"use client";
import { StoryStops, useStory } from "./landing-scroll";
import { useState } from "react";
import { Check, Clock3, FileCheck2, GitPullRequest, Layers3, LockKeyhole, Moon, Sparkles } from "lucide-react";

const projects = [
  { name:"Brand refresh", stage:"Draft", icon:Layers3, progress:0, detail:"Review the brief and confirm the deliverables." },
  { name:"Booking app", stage:"Baseline locked", icon:LockKeyhole, progress:0, detail:"Eight requirements agreed. Ready to start." },
  { name:"Client website", stage:"In delivery", icon:Clock3, progress:75, detail:"Three of four delivered. Dark mode is still open." },
  { name:"Payments API", stage:"Wrapped up", icon:FileCheck2, progress:100, detail:"All six requirements delivered. Sign-off is ready." },
];

export function LandingExamples() {
  const {track: pipeline, index: project, choose: setProject} = useStory(projects.length);
  const [hours, setHours] = useState(4);
  const {track: handoff, index: reportStep} = useStory(2);
  const report = reportStep === 1;
  const current = projects[project];
  return <>
    <section className="sc-scrub" id="pipeline" data-story={projects.length} ref={pipeline}>
      <StoryStops count={projects.length}/>
      <div className="sc-block sc-gallery">
      <p className="sc-label"><Layers3 size={17}/> Project pipeline</p>
      <h2>Four projects. One view.</h2>
      <div className="sc-board">
        {projects.map(({stage,icon:Icon,name},i)=><button key={name} aria-pressed={i===project} onClick={()=>setProject(i)}>
          <Icon size={22}/><span>{stage}</span><strong>{name}</strong>
        </button>)}
      </div>
      <div key={current.name} className="sc-project-detail" aria-live="polite">
        <div key={current.name} className="sc-dial">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r="51"/>
            <circle cx="60" cy="60" r="51" pathLength="100" strokeDasharray={current.progress+" 100"}/>
          </svg>
          <strong>{project===0?"—":current.progress+"%"}</strong>
        </div>
        <div><p className="sc-label">{current.stage}</p><h3>{current.name}</h3><p>{current.detail}</p></div>
      </div>
      </div>
    </section>
    <section className="sc-block sc-feature" id="impact">
      <div><p className="sc-label"><GitPullRequest size={17}/> Scope impact</p>
        <h2>What does “one more thing” cost?</h2>
        <p>Move the slider to estimate the impact of a late request. This example uses ₹1,000 an hour and an eight-hour day.</p>
      </div>
      <div className="sc-estimate">
        <div className="sc-request"><Moon/> Add dark mode <span>New request</span></div>
        <label htmlFor="extra-hours">Extra hours <strong>+{hours} h</strong></label>
        <input id="extra-hours" type="range" min="2" max="24" step="2" value={hours} onChange={event=>setHours(Number(event.target.value))}/>
        <output htmlFor="extra-hours">
          <span>Extra cost<strong>+₹{(hours*1000).toLocaleString("en-IN")}</strong></span>
          <span>Extra time<strong>+{hours/8} {hours===8?"day":"days"}</strong></span>
        </output>
      </div>
    </section>
    <section className="sc-scrub" id="handoff" data-story={2} ref={handoff}>
      <StoryStops count={2}/>
      <div className="sc-block sc-feature sc-handoff">
      <div className="sc-documents">
        <div className="sc-current" key={reportStep}><Report report={report}/></div>
        <div className="sc-static"><Report report={false}/><Report report={true}/></div>
      </div>
      <div><p className="sc-label"><Sparkles size={17}/> Client handoff</p>
        <h2>From agreement to sign-off.</h2>
        <p>Compare the agreement with the final report. Open items count as missed when you wrap up.</p>
        <p className="sc-handoff-state">{report ? "02 / Client sign-off" : "01 / Original scope"}</p>
      </div>
      </div>
    </section>
  </>;
}

function Report({ report }: { report: boolean }) {
  return (
      <div className="sc-paper">
        <p className="sc-label">{report?"Client sign-off":"Original scope"}</p>
        <h3>Client website</h3>
        {["Homepage","Login","Contact form"].map(name=><div key={name}><Check size={16}/>{name}<span>{report?"Delivered":"Agreed"}</span></div>)}
        {report && <div><Moon size={16}/>Dark mode<span>Added · Missed</span></div>}
      </div>
  );
}
