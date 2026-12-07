import Link from "next/link";
import { ArrowUpRight, ClipboardList } from "lucide-react";
import { changeDecision, scopeImpact, type ChangeDecision } from "../lib/advanced-scope";
import { projectTemplates, type Project } from "../lib/projects";
import { EmptyState } from "./empty-state";

export function Templates({ onCreate, error }: { onCreate: (id: string) => void; error: string }) {
  return <section className="pro-board pro-suite"><h1>Templates</h1><p className="pro-muted">Start with a brief and an editable checklist.</p>
    {error && <p role="alert" className="pro-error">{error}</p>}
    <div className="pro-template-grid">{projectTemplates.map((template) => <article className="pro-card" key={template.id}>
      <ClipboardList size={21} strokeWidth={1.5} /><h2>{template.title}</h2><p className="pro-muted">{template.description}</p>
      <ul>{template.notes.split("\n").map((line) => <li key={line}>{line.slice(2)}</li>)}</ul>
      <button type="button" className="pro-button secondary" onClick={() => onCreate(template.id)} aria-label={`Use ${template.title} template`}>Use template <ArrowUpRight size={16} /></button>
    </article>)}</div>
  </section>;
}

export function ChangeInbox({ projects, projectUrl, onReview, error }: {
  projects: readonly Project[];
  projectUrl: (id: string) => string;
  onReview: (projectId: string, itemId: string, decision: ChangeDecision) => void;
  error: string;
}) {
  const requests = projects.flatMap((project) => project.scope.phase === "locked"
    ? project.scope.addedWork.map((item) => ({ project, item, decision: changeDecision(project, item.id) })) : []);
  requests.sort((a, b) => b.item.addedAt.localeCompare(a.item.addedAt));
  return <section className="pro-board pro-suite"><h1>Change requests</h1><p className="pro-muted">Review work added after each project’s baseline. Phase 2 items stay in the history and leave active scope.</p>
    {error && <p role="alert" className="pro-error">{error}</p>}
    {requests.length === 0 && <EmptyState title="No change requests" description="Work added to a locked project will appear here." />}
    <div className="pro-request-list">{requests.map(({ project, item, decision }) => {
      const actionable = !decision && !project.wrappedAt && item.status !== "dropped";
      const status = decision === "deferred" ? "Phase 2" : decision === "approved" ? "Approved" : item.status === "dropped" ? "Dropped" : project.wrappedAt ? "Closed" : "Needs review";
      const impact = scopeImpact(project, item);
      return <article key={`${project.id}:${item.id}`} className="pro-card pro-request">
        <div><Link className="pro-muted" href={projectUrl(project.id)}>{project.title} ↗</Link><h2>{item.text}</h2><p className="pro-muted">{item.additionReason || "No reason provided"}</p>
          <p className="pro-muted font-mono">{project.tracking?.hours[item.id] ?? 0} hrs recorded{impact.addedHours > 0 && <> · +{impact.days} days{impact.cost !== null && <> · +{new Intl.NumberFormat(undefined, { style: "currency", currency: impact.currency }).format(impact.cost)}</>}</>}</p>
        </div>
        <div className="pro-request-controls"><span className="pro-health-badge" data-tone={actionable ? "watch" : "neutral"}>{status}</span>{actionable && <div className="pro-actions"><button type="button" className="pro-button secondary" onClick={() => onReview(project.id, item.id, "approved")}>Approve</button>{item.status !== "done" && <button type="button" className="pro-button secondary" onClick={() => onReview(project.id, item.id, "deferred")}>Defer to Phase 2</button>}</div>}</div>
      </article>;
    })}</div>
  </section>;
}
