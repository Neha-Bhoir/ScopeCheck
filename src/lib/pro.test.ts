import { expect, it } from "vitest";
import { completeDemoStages, createDemoProjects, estimate, exportScopeCsv, projectTracking, projectVitals, recordProjectAction, validateUpload } from "./pro";
import { applyProjectAction, createProject } from "./projects";

it("provides the three demo stages and the fourteen-hour delivery change", () => {
  const [delivery, draft, wrapped] = createDemoProjects().projects;
  expect([projectVitals(delivery).stage, projectVitals(draft).stage, projectVitals(wrapped).stage]).toEqual(["In delivery", "Draft", "Wrapped up"]);
  expect(projectVitals(delivery).extraHours).toBe(14);
  expect(projectVitals(delivery).health).toBeGreaterThanOrEqual(0);
  expect(wrapped.scope).toMatchObject({ baseline: expect.arrayContaining([expect.objectContaining({ status: "dropped" })]) });
});

it("records estimates and timestamped changes across lock, drop and wrap-up", () => {
  const at = "2026-12-03T10:00:00.000Z";
  let project = createProject("Fixture");
  const apply = (action: Parameters<typeof applyProjectAction>[1]) => { project = recordProjectAction(applyProjectAction(project, action), action, at); };
  apply({ type: "add-draft-item", id: "first", text: "Build a modern homepage", priority: "high", hours: estimate("5.25") });
  apply({ type: "lock" });
  expect(projectVitals(project)).toMatchObject({ stage: "Baseline locked", lockedHours: 5.25, risks: 1 });
  apply({ type: "add-work", id: "extra", text: "Add reporting", priority: "medium", hours: estimate("2.5"), reason: "Requested by client", at });
  apply({ type: "drop-item", id: "extra", reason: "Deferred" });
  apply({ type: "wrap-up", at });
  expect(projectTracking(project).events.map((event) => event.title)).toEqual(["Baseline locked", "Scope added", "Item dropped", "Project wrapped up"]);
  expect(projectVitals(project)).toMatchObject({ stage: "Wrapped up", extraHours: 0 });
  expect(projectTracking(project).hours.extra).toBe(2.5);
  expect(() => estimate("0")).toThrow(/greater than 0/);
});

it("escapes CSV formulas and quotes and rejects unsupported or oversized uploads", () => {
  const project = createDemoProjects().projects[1];
  if (project.scope.phase !== "draft") throw Error("Expected draft");
  const item = { ...project.scope.items[0], text: '=SUM(1,2) "test"' };
  expect(exportScopeCsv({ ...project, scope: { phase: "draft", items: [item] } })).toContain(`"'=SUM(1,2) ""test"""`);
  expect(validateUpload("brief.PDF", 100)).toBe("pdf");
  expect(() => validateUpload("brief.exe", 100)).toThrow(/TXT/);
  expect(() => validateUpload("brief.md", 1_000_000)).toThrow(/1 MB/);
});

it("adds five professional examples once without replacing existing work", () => {
  const data = createDemoProjects();
  expect(new Set(data.projects.map(p => p.id)).size).toBe(9);
  const own = createProject(data.projects[4].title);
  const existing = [...data.projects.slice(0,4), own, {...data.projects[4], title:"Edited brief"}];
  const migrated = completeDemoStages({...data, projects:existing});
  expect(migrated.projects).toHaveLength(10);
  expect(migrated.projects.slice(0,6)).toEqual(existing);
  expect(completeDemoStages(migrated)).toBe(migrated);
  const examples = data.projects.slice(4);
  expect(examples.map(p => projectVitals(p).stage)).toEqual(["Draft","Baseline locked","In delivery","In delivery","Wrapped up"]);
  expect(examples.every(p => p.preset && projectVitals(p).lockedHours > 0)).toBe(true);
  expect(examples[2].scopeDetails?.decisions).toMatchObject({"gift-note":"approved","loyalty":"deferred"});
  expect(projectVitals(examples[2]).extraHours).toBe(4);
});
