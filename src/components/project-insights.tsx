import { ProLock } from "./pro-lock";
import { Activity, AlertTriangle, Clock3, Gauge } from "lucide-react";
import type { Project } from "../lib/projects";
import { projectTracking, projectVitals } from "../lib/pro";

export function ProjectVitals({ project }: { project: Project }) {
  const vitals = projectVitals(project);
  const metrics = [
    [Activity, "Scope health score", vitals.health === null ? "No items to track" : `${vitals.health} / 100`],
    [Gauge, "Delivery readiness", vitals.readiness.label],
    [Clock3, project.scope.phase === "draft" ? "Estimated draft hours" : "Hours impact", project.scope.phase === "draft" ? `${vitals.lockedHours} hrs` : `${vitals.lockedHours} hrs · +${vitals.extraHours} hrs`],
    [AlertTriangle, "Active risks", String(vitals.risks)],
  ] as const;
  return <section className="pro-vitals" aria-label="Project vitals">{metrics.map(([Icon, label, value]) => <div key={label} className="pro-card"><span className="pro-muted"><Icon size={16} strokeWidth={1.5} /> {label}</span><strong>{value}</strong></div>)}</section>;
}

export function ProjectTimeline({ project, pro }: { project: Project; pro: boolean }) {
  const { events } = projectTracking(project);
  const { lockedAt, stage } = projectVitals(project);
  const timeline = [{ title: "Project created", at: project.createdAt, detail: undefined }, ...events].sort((first, second) => Date.parse(first.at) - Date.parse(second.at));
  return <section className="pro-card project-timeline" aria-label="Audit timeline"><h3>Audit timeline</h3>
    {!pro && <ProLock label="Read-only history" />}
    <p className="pro-muted">{stage}{lockedAt && <> · Baseline locked <time dateTime={lockedAt}>{new Date(lockedAt).toLocaleDateString()}</time></>}</p>
    <ol>{timeline.map((event, index) => <li key={`${event.title}-${index}`}><strong>{event.title}</strong><time dateTime={event.at}>{new Date(event.at).toLocaleString()}</time>{event.detail && <p>{event.detail}</p>}</li>)}</ol>
  </section>;
}

export function SignOffReport({ project }: { project: Project }) {
  if (!project.wrappedAt || project.scope.phase !== "locked") return null;
  const vitals = projectVitals(project);
  const tracking = projectTracking(project);
  return <section className="signoff-print" aria-label="Client sign-off report">
    <p>ScopeCheck · Client sign-off</p><h1>{project.title}</h1>
    <p>Wrapped up {new Date(project.wrappedAt).toLocaleDateString()} · Delivery readiness {vitals.readiness.label}</p>
    {project.deliveryDate && <p>Agreed delivery date {project.deliveryDate}</p>}
    <p>{vitals.lockedHours} baseline hours · {vitals.extraHours} additional hours</p>
    {[{ title: "Original scope", items: project.scope.baseline }, { title: "Added work", items: project.scope.addedWork }].map(({ title, items }) => <section key={title}>
      <h2>{title}</h2><table><thead><tr><th>Requirement</th><th>Status</th><th>Hours</th><th>Reason</th></tr></thead><tbody>{items.map((item) => <tr key={item.id}><td>{item.text}</td><td>{item.status === "open" ? "Missed" : item.status === "done" ? "Done" : "Dropped"}</td><td>{tracking.hours[item.id] ?? 0}</td><td>{item.dropReason ?? ("additionReason" in item ? String(item.additionReason ?? "") : "")}</td></tr>)}</tbody></table>
    </section>)}
    <p className="signoff-line">Reviewed by ______________________ &nbsp; Date ______________________</p>
    <p>Signature ____________________________________</p>
  </section>;
}
