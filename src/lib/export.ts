import type { Project } from "./projects";
import { getReadiness, priorityLabels, type AddedScopeItem, type ScopeItem } from "./scope";

const statusLabels = { done: "Done", open: "Missed", dropped: "Dropped" } as const;

function markdownText(value: string): string {
  return value.replace(/\r\n?|\n/g, " ").replace(/[\\`*_[\]<>~|#&]/g, "\\$&");
}

function summarizeScope(title: string, items: readonly (ScopeItem | AddedScopeItem)[]): string[] {
  const counts = { done: 0, open: 0, dropped: 0 };
  const rows = items.map((item) => {
    counts[item.status]++;
    const details = [`**${statusLabels[item.status]}** — ${markdownText(item.text)} (${priorityLabels[item.priority]})`];
    if (item.dropReason) details.push(markdownText(item.dropReason));
    if ("addedAt" in item) {
      details.push(`Added ${markdownText(item.addedAt)}`);
      if (item.additionReason) details.push(markdownText(item.additionReason));
    }
    return `- ${details.join(" · ")}`;
  });

  return [
    `## ${title}`,
    "",
    `Done ${counts.done} · Missed ${counts.open} · Dropped ${counts.dropped}`,
    "",
    ...(rows.length ? rows : ["No items in this section."]),
  ];
}

export function exportMarkdown(project: Project): string {
  const { scope } = project;
  if (scope.phase !== "locked") throw new Error("Lock the baseline before exporting the wrap-up summary.");

  const readiness = getReadiness(scope);
  return [
    `# ${markdownText(project.title)}`,
    "",
    ...(project.deliveryDate ? [`Delivery date ${project.deliveryDate}`, ""] : []),
    readiness.percentage === null ? readiness.label : `Readiness ${readiness.label}`,
    "",
    ...summarizeScope("Original scope", scope.baseline),
    "",
    ...summarizeScope("Added work", scope.addedWork),
    "",
  ].join("\n");
}

export function exportJson(project: Project): string {
  return JSON.stringify({ version: 1, project }, null, 2);
}
