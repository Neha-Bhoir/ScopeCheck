import { expect, it } from "vitest";
import { applyProjectAction, createProject } from "./projects";
import { markNotificationsRead, readNotifications, workspaceNotifications } from "./notifications";
import type { ProjectStorage } from "./storage";

const today = "2026-12-18";
const at = "2026-12-18T10:00:00Z";

it("creates stable review alerts, and recognizes new wording after a draft is regenerated", () => {
  const project = createProject("Website", "Build a modern homepage");
  const original = workspaceNotifications([project], false, today);
  expect(original).toHaveLength(1);
  expect(original[0]).toMatchObject({ kind: "review", projectId: project.id });
  expect(workspaceNotifications([project], false, today)).toEqual(original);
  if (project.scope.phase !== "draft") throw Error("Expected draft");
  const repeated = { ...project, scope: { phase: "draft" as const, items: [...project.scope.items, { ...project.scope.items[0], id: "repeated" }] } };
  expect(workspaceNotifications([repeated], false, today)).toHaveLength(1);
  const revised = applyProjectAction(project, { type: "save-notes", notes: "Build a fast homepage" });
  const regenerated = applyProjectAction(revised, { type: "generate-draft" });
  expect(workspaceNotifications([regenerated], false, today)[0].id).not.toBe(original[0].id);
  expect(workspaceNotifications([], false, today)).toEqual([]);
  expect(workspaceNotifications([applyProjectAction(project, { type: "lock" })], false, today)).toEqual([]);
});

it("only alerts Pro about actionable change requests and stops notifying after review", () => {
  const project = applyProjectAction(createProject("Portal", "Add login"), { type: "lock" });
  const added = applyProjectAction(project, { type: "add-work", id: "new", text: "Add search", priority: "high", at });
  expect(workspaceNotifications([added], false, today)).toEqual([]);
  expect(workspaceNotifications([added], true, today)).toMatchObject([{ kind: "change" }]);
  const approved = applyProjectAction(added, { type: "review-change", id: "new", decision: "approved" });
  expect(workspaceNotifications([approved], true, today)).toEqual([]);
  const deferred = applyProjectAction(added, { type: "review-change", id: "new", decision: "deferred" });
  expect(workspaceNotifications([deferred], true, today)).toEqual([]);
});

it("reminds only for unfinished work within two days and after the delivery date", () => {
  const draft = createProject("Portal", "Add login");
  const project = applyProjectAction(applyProjectAction(draft, { type: "lock" }), { type: "set-delivery-date", date: "2026-12-20" });
  expect(workspaceNotifications([project], false, "2026-12-17")).toEqual([]);
  const due = workspaceNotifications([project], false, today)[0];
  expect(due.kind).toBe("delivery");
  expect(workspaceNotifications([project], false, "2026-12-20")[0].id).toBe(due.id);
  expect(workspaceNotifications([project], false, "2026-12-21")[0]).toMatchObject({ kind: "overdue" });
  if (project.scope.phase !== "locked") throw Error("Expected baseline");
  const done = applyProjectAction(project, { type: "set-status", id: project.scope.baseline[0].id, status: "done" });
  expect(workspaceNotifications([done], false, today)).toEqual([]);
  const wrapped = applyProjectAction(project, { type: "wrap-up", at });
  expect(workspaceNotifications([wrapped], false, "2026-12-21")).toMatchObject([{ kind: "missed" }]);
});

it("persists read IDs across reloads without leaking them between accounts", () => {
  const values = new Map<string, string>();
  const storage: ProjectStorage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value); } };
  expect(markNotificationsRead(storage, "free-one", new Set(), ["a", "a"])).toEqual(new Set(["a"]));
  expect(readNotifications(storage, "free-one")).toEqual(new Set(["a"]));
  expect(readNotifications(storage, "free-two")).toEqual(new Set());
  values.set("broken:scopecheck:notification-read", "{broken");
  expect(readNotifications(storage, "broken")).toEqual(new Set());
  expect(markNotificationsRead(storage, "free-one", new Set(), ["b"])).toEqual(new Set(["a", "b"]));
  expect(markNotificationsRead(undefined, "free-one", new Set(["a"]), ["b"])).toEqual(new Set(["a", "b"]));
});
