import { describe, expect, it } from "vitest";
import { clarifyWording, scopeDiff, scopeImpact } from "./advanced-scope";
import { applyProjectAction, createProjectFromTemplate, projectTemplates } from "./projects";
import { createDemoProjects, projectVitals, recordProjectAction } from "./pro";

const at = "2026-12-07T10:00:00.000Z";

describe("workspace templates", () => {
  it("creates independent editable drafts for all four templates", () => {
    expect(projectTemplates.map(({ title }) => title)).toEqual(["Client Website", "SaaS MVP", "Mobile App", "API Integration"]);
    for (const template of projectTemplates) {
      const first = createProjectFromTemplate(template.id);
      const second = createProjectFromTemplate(template.id);
      expect(first).toMatchObject({ title: template.title, scope: { phase: "draft" } });
      expect(first.notes).toContain("\n");
      if (first.scope.phase !== "draft" || second.scope.phase !== "draft") throw Error("Expected drafts");
      expect(first.scope.items.length).toBeGreaterThanOrEqual(3);
      expect(first.scope.items[0].id).not.toBe(second.scope.items[0].id);
    }
    expect(() => createProjectFromTemplate("unknown")).toThrow(/template/i);
  });
});

describe("change requests and impact", () => {
  it("approves one addition and defers another while preserving their history and original scope", () => {
    const original = createDemoProjects().projects[0];
    const approved = applyProjectAction(original, { type: "review-change", id: "biometrics", decision: "approved" });
    const action = { type: "review-change", id: "translations", decision: "deferred" } as const;
    const deferred = recordProjectAction(applyProjectAction(approved, action), action, at);
    expect(scopeDiff(deferred).added.map(({ item, decision }) => [item.id, decision])).toEqual([["biometrics", "approved"], ["translations", "deferred"]]);
    expect(scopeDiff(deferred).before).toEqual(scopeDiff(original).before);
    expect(scopeImpact(deferred).addedHours).toBe(8);
    expect(deferred.tracking?.events.at(-1)?.title).toBe("Change deferred to Phase 2");
    expect(() => applyProjectAction(deferred, { type: "review-change", id: "translations", decision: "approved" })).toThrow(/reviewed/i);
    expect(() => applyProjectAction(original, { type: "review-change", id: "missing", decision: "approved" })).toThrow(/not found/i);
  });

  it("estimates extra cost at an optional rate and delay at eight working hours per day", () => {
    const project = createDemoProjects().projects[0];
    expect(scopeImpact(project)).toMatchObject({ addedHours: 14, cost: null, days: 1.75 });
    const rated = applyProjectAction(project, { type: "set-scope-rate", hourlyRate: 125.5, currency: "INR" });
    expect(scopeImpact(rated)).toMatchObject({ cost: 1757, days: 1.75, currency: "INR" });
    expect(scopeImpact(applyProjectAction(rated, { type: "set-scope-rate", hourlyRate: null, currency: "INR" })).cost).toBeNull();
    expect(() => applyProjectAction(project, { type: "set-scope-rate", hourlyRate: Infinity, currency: "USD" })).toThrow(/rate/i);
    const fractional = { ...rated, tracking: { hours: { biometrics: 0.67 }, events: [] } };
    expect(scopeImpact(applyProjectAction(fractional, { type: "set-scope-rate", hourlyRate: 1.5, currency: "USD" })).cost).toBe(1.01);
  });

  it("seeds all pipeline stages and offers questions without inventing acceptance criteria", () => {
    expect(new Set(createDemoProjects().projects.map((project) => projectVitals(project).stage))).toEqual(new Set(["Draft", "Baseline locked", "In delivery", "Wrapped up"]));
    expect(clarifyWording("Make the homepage fast and modern")).toEqual(expect.arrayContaining([expect.stringMatching(/load time/i), expect.stringMatching(/references/i)]));
  });
});
