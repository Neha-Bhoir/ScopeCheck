import { eventMessage, type PlanEvent } from "./admin";
import { changeDecision } from "./advanced-scope";
import { daysUntilDelivery } from "./delivery-date";
import type { Project } from "./projects";
import type { ProjectStorage } from "./storage";

export type NotificationKind = "subscription" | "overdue" | "delivery" | "change" | "review" | "missed";

export type WorkspaceNotification = {
  id: string;
  projectId: string;
  projectTitle: string;
  kind: NotificationKind;
  title: string;
  description: string;
};

const priority: Record<NotificationKind, number> = { subscription: -1, overdue: 0, delivery: 1, change: 2, review: 3, missed: 4 };

// Draft generation can reuse or reorder item IDs. Identify review work by
// its wording and flags so only a changed requirement creates a new alert.
function fingerprint(text: string): string {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(36);
}

export function subscriptionNotifications(events: PlanEvent[] = []): WorkspaceNotification[] {
  return events.map(event => ({ id:"plan:"+event.id, kind:"subscription", projectId:"subscription", projectTitle:"Subscription", ...eventMessage(event.outcome,event.at) }));
}

export function workspaceNotifications(projects: readonly Project[], pro: boolean, today: string): WorkspaceNotification[] {
  const result: WorkspaceNotification[] = [];
  for (const project of projects) {
    const { scope } = project;
    const add = (kind: NotificationKind, identity: string, title: string, description: string) => {
      result.push({ id: JSON.stringify([project.id, kind, identity]), projectId: project.id, projectTitle: project.title, kind, title, description });
    };
    if (project.wrappedAt && scope.phase === "locked") {
      const missed = [...scope.baseline, ...scope.addedWork].filter((item) => item.status === "open").length;
      if (missed) add("missed", project.wrappedAt, "Missed work at wrap-up", `${missed} ${missed === 1 ? "item was" : "items were"} still open when the project was wrapped up.`);
      continue;
    }

    if (scope.phase === "draft") {
      for (const item of scope.items) {
        if (item.flags?.length) add("review", fingerprint(item.text.trim().toLowerCase() + ":" + [...item.flags].sort().join(",")),
          "Checklist item needs review", item.text);
      }
    } else if (pro) {
      for (const item of scope.addedWork) {
        if (item.status !== "dropped" && !changeDecision(project, item.id)) {
          add("change", item.id, "Change request awaiting review", item.text);
        }
      }
    }

    const openCount = scope.phase === "draft" ? scope.items.length
      : [...scope.baseline, ...scope.addedWork].filter((item) => item.status === "open").length;
    if (project.deliveryDate && openCount) {
      const days = daysUntilDelivery(project.deliveryDate, today);
      if (days < 0) add("overdue", project.deliveryDate, "Delivery overdue", `${openCount} open ${openCount === 1 ? "item" : "items"} · due ${project.deliveryDate}`);
      else if (days <= 2) add("delivery", project.deliveryDate, days === 0 ? "Delivery due today" : "Delivery due soon",
        `${openCount} open ${openCount === 1 ? "item" : "items"} · due ${project.deliveryDate}`);
    }
  }
  return [...new Map(result.map((item) => [item.id, item])).values()]
    .sort((a, b) => priority[a.kind] - priority[b.kind] || a.projectTitle.localeCompare(b.projectTitle));
}

export function notificationReadKey(accountId: string) {
  return `${accountId}:scopecheck:notification-read`;
}

export function readNotifications(storage: ProjectStorage | undefined, accountId: string): Set<string> {
  try {
    const raw = storage?.getItem(notificationReadKey(accountId));
    const value: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);
  } catch {
    return new Set();
  }
}

export function markNotificationsRead(storage: ProjectStorage | undefined, accountId: string, previous: ReadonlySet<string>, ids: readonly string[]) {
  const next = new Set([...readNotifications(storage, accountId), ...previous, ...ids]);
  try { storage?.setItem(notificationReadKey(accountId), JSON.stringify([...next])); } catch { /* Keep dismissal in this session. */ }
  return next;
}
