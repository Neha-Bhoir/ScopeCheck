import { UpgradeButton } from "./account-controls";
import { ProLock } from "./pro-lock";
import Link from "next/link";
import { ArrowUpRight, ClipboardList, FileText } from "lucide-react";
import { changeDecision, scopeImpact, type ChangeDecision } from "../lib/advanced-scope";
import { projectTemplates, type Project, type ProjectAction } from "../lib/projects";
import { priorityLabels } from "../lib/scope";
import type { CustomTemplate } from "../lib/workspace-ux";
import { EmptyState } from "./empty-state";
import { ChangeDialog, TemplateDialog } from "./workspace-dialogs";

export function Templates({ pro, onCreate, onSave, onUseCustom, custom, error }: {
  pro: boolean;
  onCreate: (id: string) => void;
  onSave: (template: CustomTemplate) => void;
  onUseCustom: (template: CustomTemplate) => void;
  custom: readonly CustomTemplate[];
  error: string;
}) {
  const cards = [
    ...custom.map((template) => ({ id: template.id, name: template.name, description: template.description, rows: template.rows, custom: true, use: () => onUseCustom(template) })),
    ...projectTemplates.map((template) => ({ id: template.id, name: template.title, description: template.description,
      rows: template.notes.split("\n").map((line) => ({ text: line.slice(2), hours: undefined })), custom: false, use: () => onCreate(template.id) })),
  ];
  return <section className="pro-board pro-suite">
    <header className="pro-suite-header"><div><h1>Templates</h1><p className="pro-muted">{pro ? "Start with a ready-made checklist or save one you use often." : "Preview the checklists below. Use or create templates with Pro."}</p></div>{pro ? <TemplateDialog onSave={onSave} /> : <UpgradeButton feature="Create template" />}</header>
    {error && <p role="alert" className="pro-error">{error}</p>}
    <div className="pro-template-grid">{cards.map((template) => {
      const Icon = template.custom ? FileText : ClipboardList;
      return <article className="pro-card pro-template-card" data-locked={!pro} key={template.id}>
        <div className="pro-template-card-meta"><span className="pro-template-icon"><Icon size={19} strokeWidth={1.5} /></span><span className="pro-health-badge">{template.custom ? "Custom" : "Built-in"}</span></div>
        <div><h2>{template.name}</h2>{template.description && <p className="pro-muted">{template.description}</p>}</div>
        {pro ? <details className="pro-template-preview"><summary>{template.rows.length} checklist {template.rows.length === 1 ? "item" : "items"}</summary>
          <ul>{template.rows.map((row, index) => <li key={index}>{row.text}{row.hours !== undefined && <span> · {row.hours} hrs</span>}</li>)}</ul>
        </details> : <div className="pro-template-preview">
          <p>{template.rows.length} checklist {template.rows.length === 1 ? "item" : "items"}</p>
          <ul>{template.rows.slice(0, 3).map((row, index) => <li key={index}>{row.text}</li>)}</ul>
        </div>}
        {pro ? <button type="button" className="pro-button secondary" onClick={template.use} aria-label={`Use ${template.name} template`}>Use template <ArrowUpRight size={16} /></button> : <UpgradeButton feature="Use template" card />}
      </article>;
    })}</div>
  </section>;
}

export function ChangeInbox({ pro, projects, projectUrl, onReview, onCreate, error }: {
  pro: boolean;
  projects: readonly Project[];
  projectUrl: (id: string) => string;
  onReview: (projectId: string, itemId: string, decision: ChangeDecision) => void;
  onCreate: (projectId: string, action: Extract<ProjectAction, { type: "add-work" }>) => string | undefined;
  error: string;
}) {
  const canCreate = projects.some((project) => project.scope.phase === "locked" && !project.wrappedAt);
  const requests = projects.flatMap((project) => project.scope.phase === "locked"
    ? project.scope.addedWork.map((item) => ({ project, item, decision: changeDecision(project, item.id) })) : []);
  requests.sort((a, b) => b.item.addedAt.localeCompare(a.item.addedAt));
  return <section className="pro-board pro-suite">
    <header className="pro-suite-header"><div><h1>Change Requests</h1><p className="pro-muted">Review work added after a baseline is locked.</p></div>{pro ? <ChangeDialog projects={projects} onCreate={onCreate} /> : <ProLock label="New change request" />}</header>
    {!pro && <p className="pro-muted">Read-only history. Creating, approving, and deferring requests requires Pro.</p>}
    {pro && !canCreate && <p className="pro-muted">Lock a project’s baseline to submit a change request.</p>}
    {error && <p role="alert" className="pro-error">{error}</p>}
    {requests.length === 0 && <EmptyState title="No change requests" description="Work added to a locked project will appear here." />}
    <div className="pro-request-list">{requests.map(({ project, item, decision }) => {
      const actionable = !decision && !project.wrappedAt && item.status !== "dropped";
      const status = decision === "deferred" ? "Phase 2" : decision === "approved" ? "Approved" : item.status === "dropped" ? "Dropped" : project.wrappedAt ? "Closed" : "Needs review";
      const impact = scopeImpact(project, item);
      return <article key={`${project.id}:${item.id}`} className="pro-card pro-request">
        <div className="pro-request-content"><Link className="pro-muted pro-request-project" href={projectUrl(project.id)}>{project.title} <ArrowUpRight size={14} /></Link><h2>{item.text}</h2><p className="pro-muted">{item.additionReason || "No reason provided"}</p>
          <div className="pro-request-meta"><span>{priorityLabels[item.priority]}</span><span>{project.tracking?.hours[item.id] ?? 0} hrs estimated</span>
            {impact.addedHours > 0 && <><span>+{impact.days} {impact.days === 1 ? "day" : "days"}</span>{impact.cost !== null && <span>+{new Intl.NumberFormat(undefined, { style: "currency", currency: impact.currency }).format(impact.cost)}</span>}</>}
          </div>
        </div>
        <div className="pro-request-controls"><span className="pro-health-badge" data-tone={actionable ? "watch" : "neutral"}>{status}</span>{actionable && !pro && <ProLock label="Review request" />}{actionable && pro && <div className="pro-actions"><button type="button" className="pro-button secondary" onClick={() => onReview(project.id, item.id, "approved")}>Approve</button>{item.status !== "done" && <button type="button" className="pro-button secondary" onClick={() => onReview(project.id, item.id, "deferred")}>Defer to Phase 2</button>}</div>}</div>
      </article>;
    })}</div>
  </section>;
}
