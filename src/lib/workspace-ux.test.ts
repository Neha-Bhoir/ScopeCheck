import { describe, expect, it } from "vitest";
import { applyProjectAction, createProject } from "./projects";
import { recordProjectAction } from "./pro";
import { loadProjects, saveProjects, type ProjectStorage } from "./storage";
import { createCustomTemplate, createInboxChange, instantiateTemplate, workspaceAnalytics } from "./workspace-ux";

const date = new Date(2026, 11, 8, 12);
const iso = date.toISOString();

describe("workspace templates", () => {
  it("persists authored checklist lines and optional hours and creates independent drafts", () => {
    const template = createCustomTemplate({ name: "Client handoff", description: "A repeatable closeout", rows: [
      { text: "Share PDFs, source files, and notes", hours: "1.5" }, { text: "Confirm sign-off", hours: "" }, { text: "", hours: "" },
    ] }, "custom-1");
    const map = new Map<string, string>();
    const storage: ProjectStorage = { getItem: (key) => map.get(key) ?? null, setItem: (key, value) => { map.set(key, value); } };
    expect(saveProjects({ projects: [], samplesLoaded: true, templates: [template] }, storage)).toBe(true);
    expect(loadProjects(storage)).toMatchObject({ ok: true, data: { templates: [template] } });
    const draft = instantiateTemplate(template);
    if (draft.scope.phase !== "draft") throw Error("Expected a draft");
    expect(draft.scope.items.map((item) => item.text)).toEqual(["Share PDFs, source files, and notes", "Confirm sign-off"]);
    expect(draft.tracking?.hours).toEqual({ [draft.scope.items[0].id]: 1.5 });
    expect(instantiateTemplate(template).id).not.toBe(draft.id);
  });

  it("rejects templates without a name or checklist and hours without a line", () => {
    expect(() => createCustomTemplate({ name: "", description: "", rows: [] }, "id")).toThrow(/name/i);
    expect(() => createCustomTemplate({ name: "Template", description: "", rows: [] }, "id")).toThrow(/checklist/i);
    expect(() => createCustomTemplate({ name: "Template", description: "", rows: [{ text: "", hours: "2" }] }, "id")).toThrow(/checklist/i);
  });
});

describe("inbox changes and analytics", () => {
  const base = { ...createProject("Portal", "- Publish homepage"), createdAt: new Date(2026, 11, 2, 9).toISOString() };
  const locked = recordProjectAction(applyProjectAction(base, { type: "lock" }), { type: "lock" }, new Date(2026, 11, 3, 9).toISOString());
  const action = createInboxChange({ title: " Add reporting ", priority: "medium", hours: "3.5", reason: " Requested by product " }, "request-1", iso);

  it("uses the shared add-work action and rejects wrapped or unlocked projects and invalid form values", () => {
    const updated = recordProjectAction(applyProjectAction(locked, action), action, iso);
    expect(updated.scope).toMatchObject({ addedWork: [{ id: "request-1", text: "Add reporting", priority: "medium", additionReason: "Requested by product" }] });
    expect(updated.tracking?.hours["request-1"]).toBe(3.5);
    expect(() => applyProjectAction(base, action)).toThrow(/lock/i);
    expect(() => applyProjectAction(applyProjectAction(locked, { type: "wrap-up", at: iso }), action)).toThrow(/wrapped/i);
    expect(() => createInboxChange({ title: "Add reporting", priority: "unknown", hours: "3", reason: "Client" }, "id", iso)).toThrow(/priority/i);
    expect(() => createInboxChange({ title: "Add reporting", priority: "high", hours: "0", reason: "Client" }, "id", iso)).toThrow(/hours/i);
  });

  it("calculates stage, active added hours, local period activity, all-time changes, and open priorities", () => {
    const added = recordProjectAction(applyProjectAction(locked, action), action, iso);
    const active = { ...added, tracking: { ...added.tracking!, hours: { ...added.tracking!.hours, [base.scope.phase === "draft" ? base.scope.items[0].id : ""]: 8 } } };
    const closed = { ...applyProjectAction(locked, { type: "wrap-up", at: iso }), id: "wrapped", createdAt: new Date(2026, 10, 30, 9).toISOString(), tracking: undefined };
    const draft = { ...createProject("Future", "- Draft item"), createdAt: new Date(2026, 11, 20).toISOString() };
    const result = workspaceAnalytics([active, closed, draft], date);
    expect(result).toMatchObject({ stages: [1, 0, 1, 1], completed: 1, inProgress: 2, originalHours: 8, extraHours: 3.5, totalChanges: 1,
      week: { created: 0, added: 1, wrapped: 1, total: 2 }, month: { created: 1, added: 1, wrapped: 1, total: 4 } });
    expect(result.upcoming.map((entry) => entry.item.text)).toEqual(["Publish homepage", "Add reporting"]);
    const deferred = applyProjectAction(active, { type: "review-change", id: "request-1", decision: "deferred" });
    expect(workspaceAnalytics([deferred], date)).toMatchObject({ extraHours: 0, totalChanges: 1 });
    const dropped = applyProjectAction(active, { type: "drop-item", id: "request-1", reason: "Removed" });
    expect(workspaceAnalytics([dropped], date)).toMatchObject({ extraHours: 0, totalChanges: 1 });
    expect(workspaceAnalytics([], date)).toMatchObject({ completed: 0, originalHours: 0, upcoming: [] });
    expect(workspaceAnalytics([locked], date).stages).toEqual([0, 1, 0, 0]);
  });

  it("orders upcoming work by Urgent, High, and then Medium", () => {
    const withMedium = applyProjectAction(locked, action);
    const withUrgent = applyProjectAction(withMedium, { ...action, id: "urgent", text: "Fix checkout", priority: "urgent" });
    expect(workspaceAnalytics([withUrgent], date).upcoming.map(({ item }) => item.priority)).toEqual(["urgent", "high", "medium"]);
  });
});
