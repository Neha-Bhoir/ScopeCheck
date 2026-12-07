"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Columns3, List, Search } from "lucide-react";
import type { Project } from "../lib/projects";
import { projectStages, projectVitals } from "../lib/pro";
import { getScopeCounts } from "../lib/scope";

export function WorkspaceList({ projects, initialView, reports, projectUrl }: { projects: readonly Project[]; initialView: "list" | "pipeline"; reports: boolean; projectUrl: (id: string) => string }) {
  const [view, setView] = useState(initialView);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("newest");
  const cards = projects.filter((project) => (!reports || project.wrappedAt) && project.title.toLowerCase().includes(search.trim().toLowerCase())).map((project) => ({ project, ...projectVitals(project) }));
  cards.sort((left, right) => sort === "hours" ? (right.lockedHours + right.extraHours) - (left.lockedHours + left.extraHours) : sort === "risk" ? right.risks - left.risks : Date.parse(right.project.createdAt) - Date.parse(left.project.createdAt));
  const totals = cards.reduce((summary, card) => {
    const { original, added } = getScopeCounts(card.project.scope);
    return {
      done: summary.done + original.done + added.done,
      open: summary.open + original.open + added.open,
      health: summary.health + (card.health ?? 0),
      scored: summary.scored + (card.health === null ? 0 : 1),
      hours: summary.hours + card.lockedHours,
      extra: summary.extra + card.extraHours,
      risks: summary.risks + card.risks,
    };
  }, { done: 0, open: 0, health: 0, scored: 0, hours: 0, extra: 0, risks: 0 });
  const active = totals.done + totals.open;

  function renderCard(card: typeof cards[number]) {
    const health = card.health;
    const tone = health === null ? "neutral" : health >= 75 ? "healthy" : health >= 50 ? "watch" : "risk";
    const status = tone === "healthy" ? "Healthy" : tone === "watch" ? "Needs attention" : tone === "risk" ? "At risk" : "Unscored";
    return <Link className="pro-card pro-project-card" key={card.project.id} href={projectUrl(card.project.id)}>
      <span className="pro-muted">{card.stage}</span><h3>{card.project.title} <ArrowUpRight size={16} strokeWidth={1.5} /></h3>
      <span className="pro-health-badge" data-tone={tone}>{status}{health !== null && ` · ${health}`}</span>
      <div className="pro-project-metrics"><span>{card.readiness.label}</span><span>{card.extraHours ? `+${card.extraHours} hrs` : `${card.lockedHours} hrs`}</span><span>{card.risks} {card.risks === 1 ? "risk" : "risks"}</span></div>
      {card.readiness.percentage !== null && <progress className="pro-card-progress" max={100} value={card.readiness.percentage} aria-label={`${card.project.title} delivery readiness`} />}
    </Link>;
  }

  return <section className="pro-board">
    <header><p className="pro-muted">Workspace</p><h1>{reports ? "Reports" : "Project overview"}</h1></header>
    <div className="pro-toolbar">
      <label className="pro-search"><Search size={16} strokeWidth={1.5} /><input aria-label="Search projects" placeholder="Search projects" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
      <select aria-label="Sort projects" value={sort} onChange={(event) => setSort(event.target.value)}><option value="newest">Newest</option><option value="hours">Highest hours</option><option value="risk">Risk level</option></select>
      {!reports && <div className="pro-actions"><button className="pro-button secondary" aria-pressed={view === "pipeline"} onClick={() => setView("pipeline")}><Columns3 size={16} strokeWidth={1.5}/> Pipeline</button><button className="pro-button secondary" aria-pressed={view === "list"} onClick={() => setView("list")}><List size={16} strokeWidth={1.5}/> List</button></div>}
    </div>
    {!reports && cards.length > 0 && <section className="pro-vitals" aria-label="Workspace vitals">
      {[ ["Scope health score", totals.scored ? `${Math.round(totals.health / totals.scored)} / 100` : "No items to track"],
        ["Delivery readiness", active ? `${Math.round(totals.done / active * 100)}%` : "No items to track"],
        ["Hours impact", `${totals.hours} hrs · +${totals.extra} hrs`], ["Active risks", totals.risks] ].map(([label, value]) => <div key={label} className="pro-card"><span className="pro-muted">{label}</span><strong>{value}</strong></div>)}
    </section>}
    {!cards.length && <div className="pro-card"><h2>{search ? "No matching projects" : reports ? "No wrapped-up projects" : "No projects yet"}</h2><p className="pro-muted">{search ? "Try a shorter search." : reports ? "Wrap up a project to see it here." : "Create a project to turn a brief into an editable checklist."}</p></div>}
    {cards.length > 0 && (view === "pipeline" && !reports ? <div className="pro-pipeline">{projectStages.map((stage) => <section key={stage}><h2>{stage}<span>{cards.filter((card) => card.stage === stage).length}</span></h2>{cards.filter((card) => card.stage === stage).map(renderCard)}</section>)}</div> : <div className="pro-list">{cards.map(renderCard)}</div>)}
  </section>;
}
