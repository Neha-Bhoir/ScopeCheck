import { changeDecision, scopeImpact } from "./advanced-scope";
import { flagChecklistItems } from "./draftChecklist";
import { createProject, type Project, type ProjectAction } from "./projects";
import { estimate, projectStages, projectTracking, projectVitals } from "./pro";
import { isScopePriority, scopePriorities } from "./scope";

export const templateRowLimit = 40;
export type CustomTemplate = {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly rows: readonly { text: string; hours?: number }[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function validTemplate(value: unknown): value is CustomTemplate {
  return isRecord(value) && typeof value.id === "string" && Boolean(value.id.trim())
    && typeof value.name === "string" && Boolean(value.name.trim()) && value.name.length <= 160
    && typeof value.description === "string" && value.description.length <= 500
    && Array.isArray(value.rows) && value.rows.length > 0 && value.rows.length <= templateRowLimit
    && value.rows.every((row: unknown) => isRecord(row) && typeof row.text === "string" && Boolean(row.text.trim()) && row.text.length <= 300
      && (row.hours === undefined || (typeof row.hours === "number" && Number.isFinite(row.hours) && row.hours > 0 && row.hours <= 10_000)));
}

export function createCustomTemplate(input: { name: string; description: string; rows: readonly { text: string; hours: string }[] }, id: string): CustomTemplate {
  const name = input.name.trim();
  const description = input.description.trim();
  if (!name || name.length > 160) throw Error("Enter a template name of up to 160 characters.");
  if (description.length > 500) throw Error("Keep the description under 501 characters.");
  if (input.rows.length > templateRowLimit) throw Error(`Use at most ${templateRowLimit} checklist lines.`);
  const rows = input.rows.flatMap((row) => {
    const text = row.text.trim();
    const hours = row.hours.trim();
    if (!text && !hours) return [];
    if (!text || text.length > 300) throw Error("Each checklist line with an estimate needs wording of up to 300 characters.");
    return [{ text, ...(hours ? { hours: estimate(hours) } : {}) }];
  });
  if (rows.length === 0) throw Error("Add at least one checklist line.");
  return { id, name, description, rows };
}

export function instantiateTemplate(template: CustomTemplate): Project {
  const project = createProject(template.name);
  const reviewed = flagChecklistItems(template.rows.map((row) => row.text));
  const items = reviewed.map((item, index) => ({ ...item, id: `${project.id}-item-${index + 1}`, priority: "high" as const }));
  const hours = Object.fromEntries(items.flatMap((item, index) => {
    const estimate = template.rows[index].hours;
    return estimate === undefined ? [] : [[item.id, estimate]];
  }));
  return { ...project, notes: template.rows.map((row) => `- ${row.text}`).join("\n"), scope: { phase: "draft", items }, tracking: { hours, events: [] } };
}

export function createInboxChange(input: { title: string; priority: string; hours: string; reason: string }, id: string, at: string): Extract<ProjectAction, { type: "add-work" }> {
  const text = input.title.trim();
  const reason = input.reason.trim();
  if (!text || text.length > 300) throw Error("Enter a change title of up to 300 characters.");
  if (!reason || reason.length > 500) throw Error("Enter a reason of up to 500 characters.");
  if (!isScopePriority(input.priority)) throw Error("Choose a priority.");
  return { type: "add-work", id, text, priority: input.priority, hours: estimate(input.hours), reason, at };
}

type ActivityKind = "created" | "added" | "wrapped" | "other";
const projectEventTitles = new Set(["Project created", "Scope added", "Project wrapped up"]);

export function workspaceAnalytics(projects: readonly Project[], now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();
  const weekStart = new Date(year, month, day - ((now.getDay() + 6) % 7)).getTime();
  const monthStart = new Date(year, month, 1).getTime();
  const cutoff = now.getTime();
  const stages = projectStages.map(() => 0);
  const week = { created: 0, added: 0, wrapped: 0, other: 0, total: 0 };
  const monthActivity = { ...week };
  let originalHours = 0;
  let extraHours = 0;
  let totalChanges = 0;

  function record(value: string, kind: ActivityKind) {
    const time = Date.parse(value);
    if (!Number.isFinite(time) || time > cutoff) return;
    if (time >= weekStart) {
      week[kind]++;
      week.total++;
    }
    if (time >= monthStart) {
      monthActivity[kind]++;
      monthActivity.total++;
    }
  }

  for (const project of projects) {
    const vitals = projectVitals(project);
    stages[projectStages.indexOf(vitals.stage)]++;
    record(project.createdAt, "created");
    if (project.wrappedAt) record(project.wrappedAt, "wrapped");
    if (project.scope.phase === "locked") {
      originalHours += vitals.lockedHours;
      extraHours += scopeImpact(project).addedHours;
      totalChanges += project.scope.addedWork.length;
      for (const item of project.scope.addedWork) record(item.addedAt, "added");
    }
    for (const event of projectTracking(project).events) if (!projectEventTitles.has(event.title)) record(event.at, "other");
  }

  const upcoming = projects.flatMap((project) => project.scope.phase === "locked" && !project.wrappedAt
    ? [...project.scope.baseline, ...project.scope.addedWork].filter((item) => item.status === "open" && changeDecision(project, item.id) !== "deferred")
      .map((item) => ({ project, item })) : []);
  upcoming.sort((a, b) => scopePriorities.indexOf(a.item.priority) - scopePriorities.indexOf(b.item.priority)
    || Date.parse(a.project.createdAt) - Date.parse(b.project.createdAt));

  return { stages, completed: stages[3], inProgress: projects.length - stages[3], originalHours: Math.round(originalHours * 100) / 100,
    extraHours: Math.round(extraHours * 100) / 100, totalChanges, week, month: monthActivity, upcoming: upcoming.slice(0, 8) };
}
