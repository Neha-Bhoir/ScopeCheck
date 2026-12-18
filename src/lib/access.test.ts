import { expect, it } from "vitest";
import { createProject, createProjectFromTemplate, editableCopy } from "./projects";
import { startTemplate, canAddProject, canChangeProject, saveTemplate } from "./access";
import { completeDemoStages, createDemoProjects } from "./pro";

it("checks the latest project count and protects custom template creation", () => {
  const data = createDemoProjects();
  const template = { id: "id", name: "Launch", description: "", rows: [{ text: "Review" }] };
  expect(canAddProject(false, 2)).toBe(true);
  expect(canAddProject(false, 3)).toBe(false);
  expect(canAddProject(true, 4)).toBe(true);
  expect(() => saveTemplate(data, template, false)).toThrow(/Pro/);
  expect(saveTemplate(data, template, true).templates).toEqual([template]);
});

it("keeps existing changes read-only on Free and allows original delivery updates", () => {
  const project = createDemoProjects().projects[0];
  if (project.scope.phase !== "locked") throw Error("Expected locked project");
  const id = project.scope.addedWork[0].id;
  for (const action of [
    { type: "add-work", id: "new", text: "Add reports", priority: "high", at: project.createdAt },
    { type: "review-change", id, decision: "approved" },
    { type: "review-change", id, decision: "deferred" },
    { type: "drop-item", id, reason: "Later" },
    { type: "set-status", id, status: "done" },
  ] as const) {
    expect(canChangeProject(false, project, action)).toBe(false);
    expect(canChangeProject(true, project, action)).toBe(true);
  }
  expect(canChangeProject(false, project, { type: "apply-ai-draft", notes: "", expectedItems: [], items: [] })).toBe(true);
  expect(canChangeProject(false, project, { type: "set-delivery-date", date: "2026-12-20" })).toBe(true);
  expect(canChangeProject(false, project, { type: "set-status", id: project.scope.baseline[0].id, status: "open" })).toBe(true);
  for (const type of ["generate-draft", "lock"] as const) expect(canChangeProject(false, project, { type })).toBe(true);
});

it("checks access before invoking a template and creates separate editable drafts", () => {
  const create = () => createProjectFromTemplate("website");
  expect(() => startTemplate(false, create)).toThrow(/Pro/);
  const preset = startTemplate(true, create);
  expect(preset.preset).toBe(true);
  for (const source of [preset, ...createDemoProjects().projects]) {
    const copy = editableCopy(source);
    expect(copy.id).not.toBe(source.id);
    expect(copy.preset).toBeUndefined();
    expect(copy.scope.phase).toBe("draft");
    expect(copy.wrappedAt).toBeUndefined();
  }
});

it("protects older demo seeds without locking a project just because it shares a title", () => {
  const data = createDemoProjects();
  const own = createProject("Clinic Portal Redesign", "My own checklist");
  const legacy = data.projects.map((project) => ({ ...project, preset: undefined }));
  const restored = completeDemoStages({ ...data, projects: [own, ...legacy] });
  expect(restored.projects[0].preset).toBeUndefined();
  expect(restored.projects.slice(1).every((project) => project.preset)).toBe(true);
});
