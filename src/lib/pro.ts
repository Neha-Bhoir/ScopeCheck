import { createProject, type Project, type ProjectAction, type ProjectData } from "./projects";
import { addWork, dropItem, getReadiness, lockBaseline, priorityLabels, setItemStatus, type ScopeItemInput } from "./scope";
import { changeDecision } from "./advanced-scope";

export const projectStages = ["Draft", "Baseline locked", "In delivery", "Wrapped up"] as const;
export type AuditEvent = { at: string; title: string; detail?: string };
export type ProjectTracking = { hours: Readonly<Record<string, number>>; events: readonly AuditEvent[] };
export const freeProjectLimit = 3;
const emptyTracking: ProjectTracking = { hours: {}, events: [] };

export function projectTracking(project: Project) {
  return project.tracking ?? emptyTracking;
}

export function validTracking(value: unknown): value is ProjectTracking {
  if (!value || typeof value !== "object" || !("hours" in value) || !("events" in value)) return false;
  const { hours, events } = value;
  return Boolean(hours && typeof hours === "object" && !Array.isArray(hours)
    && Object.values(hours).every((number) => typeof number === "number" && Number.isFinite(number) && number >= 0 && number <= 10_000)
    && Array.isArray(events) && events.every((event) => event && typeof event.at === "string" && Number.isFinite(Date.parse(event.at))
      && typeof event.title === "string" && (event.detail === undefined || typeof event.detail === "string")));
}

export function estimate(value: unknown): number {
  if (typeof value !== "string" || !value.trim()) throw Error("Enter estimated hours.");
  const hours = Number(value);
  if (!Number.isFinite(hours) || hours <= 0 || hours > 10_000) throw Error("Estimated hours must be greater than 0 and at most 10,000.");
  return Math.round(hours * 100) / 100 || 0.01;
}

export function recordProjectAction(updated: Project, action: ProjectAction, now: string): Project {
  const before = projectTracking(updated);
  const events: AuditEvent[] = [];
  let hours = before.hours;
  if ((action.type === "add-draft-item" || action.type === "edit-draft-item" || action.type === "add-work") && action.hours !== undefined) {
    hours = { ...hours, [action.id]: action.hours };
  }
  if (action.type === "lock") events.push({ at: now, title: "Baseline locked" });
  if (action.type === "add-work") events.push({ at: action.at, title: "Scope added", detail: `${action.text} · +${action.hours ?? 0} hrs${action.reason?.trim() ? ` · ${action.reason.trim()}` : ""}` });
  if (action.type === "drop-item" && updated.scope.phase === "locked") {
    const item = [...updated.scope.baseline, ...updated.scope.addedWork].find((entry) => entry.id === action.id);
    events.push({ at: now, title: "Item dropped", detail: `${item?.text ?? "Item"} · ${action.reason.trim()}` });
  }
  if (action.type === "wrap-up") events.push({ at: action.at, title: "Project wrapped up" });
  if (action.type === "review-change" && updated.scope.phase === "locked") {
    const detail = updated.scope.addedWork.find((item) => item.id === action.id)?.text;
    events.push({ at: now, title: action.decision === "approved" ? "Change approved" : "Change deferred to Phase 2", detail });
  }
  if (action.type === "generate-draft" || action.type === "apply-ai-draft") hours = {};
  if (action.type === "remove-draft-item") {
    hours = Object.fromEntries(Object.entries(hours).filter(([id]) => id !== action.id));
  }
  return events.length || hours !== before.hours ? { ...updated, tracking: { hours, events: [...before.events, ...events] } } : updated;
}

export function projectVitals(project: Project) {
  const tracking = projectTracking(project);
  const original = project.scope.phase === "draft" ? project.scope.items : project.scope.baseline;
  const added = project.scope.phase === "draft" ? [] : project.scope.addedWork;
  const totalHours = (items: readonly ScopeItemInput[]) => items.reduce((sum, item) => sum + (tracking.hours[item.id] ?? 0), 0);
  const readiness = getReadiness(project.scope);
  const risks = project.scope.phase === "draft"
    ? project.scope.items.filter((item) => item.flags?.length).length
    : [...project.scope.baseline, ...added].filter((item) => item.status !== "dropped" && (item.flags?.length || (project.wrappedAt && item.status === "open"))).length;
  const lockedHours = totalHours(original);
  const extraHours = totalHours(added.filter((item) => changeDecision(project, item.id) !== "deferred"));
  const stage: typeof projectStages[number] = project.wrappedAt ? "Wrapped up" : project.scope.phase === "draft" ? "Draft"
    : added.length || project.scope.baseline.some((item) => item.status !== "open") ? "In delivery" : "Baseline locked";
  const health = readiness.percentage === null ? null : Math.max(0, Math.round(60 + readiness.percentage * 0.4 - risks * 8 - Math.min(30, extraHours / Math.max(lockedHours, 1) * 30)));
  return { stage, readiness, lockedHours, extraHours, risks, health, lockedAt: tracking.events.find((event) => event.title === "Baseline locked")?.at };
}

function csv(value: string | number) {
  const text = String(value);
  const safe = /^[\s\uFEFF]*(?:[=+\-@]|[\t\r\n])/u.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportScopeCsv(project: Project): string {
  const { scope } = project;
  const { hours } = projectTracking(project);
  const original = (scope.phase === "draft" ? scope.items : scope.baseline).map((item) => ({ ...item, group: "Original scope" }));
  const added = scope.phase === "locked" ? scope.addedWork.map((item) => ({ ...item, group: "Added work" })) : [];
  const rows = [...original, ...added].map((item) => {
    const status = "status" in item ? String(item.status) : "open";
    return [item.group, item.text, priorityLabels[item.priority], status === "open" && project.wrappedAt ? "missed" : status, hours[item.id] ?? 0,
      "dropReason" in item ? String(item.dropReason ?? "") : "", "additionReason" in item ? String(item.additionReason ?? "") : ""];
  });
  return [["Scope", "Requirement", "Priority", "Status", "Hours", "Drop reason", "Change reason"], ...rows].map((row) => row.map(csv).join(",")).join("\r\n");
}

export function validateUpload(name: string, bytes: number): "txt" | "md" | "pdf" {
  const extension = name.split(".").at(-1)?.toLowerCase();
  if (extension !== "txt" && extension !== "md" && extension !== "pdf") throw Error("Choose a TXT, Markdown (.md), or PDF file.");
  if (bytes <= 0 || bytes >= 1_000_000) throw Error("Choose a nonempty file under 1 MB.");
  return extension;
}

export function createDemoProjects(): ProjectData {
  const date = "2026-11-20T10:00:00.000Z";
  const delivery = createProject("FinTech Mobile Onboarding", "- Design identity verification\n- Build account setup\n- Add confirmation email");
  let scope = lockBaseline(delivery.scope);
  scope = setItemStatus(scope, scope.baseline[0].id, "done");
  scope = addWork(scope, { id: "biometrics", text: "Add biometric sign-in", priority: "high" }, date, "Client request");
  scope = addWork(scope, { id: "translations", text: "Add two onboarding languages", priority: "medium" }, date, "Pilot feedback");
  const clinic = createProject("Clinic Portal Redesign", "Hi, we need a homepage, appointment booking form with name and email, and login. If possible, add text reminders later.");
  const analytics = createProject("Q4 Analytics Migration", "- Migrate event tracking\n- Update the attribution dashboard\n- Replace the archive export");
  let report = lockBaseline(analytics.scope);
  report = setItemStatus(report, report.baseline[0].id, "done");
  report = dropItem(report, report.baseline[2].id, "The client retained the existing archive.");
  return { samplesLoaded: true, demoStagesLoaded: true, projects: [
    { ...delivery, preset: true, createdAt: "2026-11-16T10:00:00.000Z", scope, tracking: { hours: { ...Object.fromEntries(scope.baseline.map((item) => [item.id, 10])), biometrics: 8, translations: 6 }, events: [
      { at: date, title: "Baseline locked" }, { at: date, title: "Scope added", detail: "Biometric sign-in · +8 hrs · Client request" },
      { at: date, title: "Scope added", detail: "Two languages · +6 hrs · Pilot feedback" },
    ] } },
    { ...clinic, preset: true },
    { ...analytics, preset: true, createdAt: "2026-11-12T10:00:00.000Z", scope: report, wrappedAt: date, tracking: { hours: Object.fromEntries(report.baseline.map((item) => [item.id, 8])), events: [
      { at: date, title: "Baseline locked" }, { at: date, title: "Item dropped", detail: "The client retained the existing archive." }, { at: date, title: "Project wrapped up" },
    ] } },
    lockedDemoProject(),
  ] };
}

const lockedDemoId = "demo-retail-help-center";

function lockedDemoProject(): Project {
  const project = createProject("Retail Help Center", "- Publish an order help page\n- Write the return policy\n- Add a contact support form");
  const scope = lockBaseline(project.scope);
  return { ...project, preset: true, id: lockedDemoId, createdAt: "2026-11-25T10:00:00.000Z", scope,
    tracking: { hours: Object.fromEntries(scope.baseline.map((item, index) => [item.id, [6, 4, 8][index]])), events: [{ at: "2026-11-27T10:00:00.000Z", title: "Baseline locked" }] } };
}

export function completeDemoStages(data: ProjectData): ProjectData {
  const projects = [...data.projects];
  let changed = !data.demoStagesLoaded;
  // Older demo workspaces used random IDs. Match their original seed data as well as titles.
  const seeds = [
    { title: "FinTech Mobile Onboarding", createdAt: "2026-11-16T10:00:00.000Z" },
    { title: "Q4 Analytics Migration", createdAt: "2026-11-12T10:00:00.000Z" },
    { title: "Clinic Portal Redesign", notes: "Hi, we need a homepage, appointment booking form with name and email, and login. If possible, add text reminders later." },
    { title: "Retail Help Center", id: lockedDemoId },
  ];
  for (const seed of seeds) {
    const index = projects.findLastIndex((project) => project.title === seed.title &&
      (project.id === seed.id || project.createdAt === seed.createdAt || project.notes === seed.notes));
    if (index >= 0 && !projects[index].preset) {
      projects[index] = { ...projects[index], preset: true };
      changed = true;
    }
  }
  if (!changed) return data;
  if (!data.demoStagesLoaded && !projects.some((project) => project.id === lockedDemoId)) projects.push(lockedDemoProject());
  return { ...data, demoStagesLoaded: true, projects };
}
