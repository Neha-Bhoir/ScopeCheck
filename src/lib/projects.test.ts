import { describe, expect, it } from "vitest";
import { createProject, loadSampleProjects } from "./projects";

describe("createProject", () => {
  it("keeps the source notes and drafts open work with priorities and review flags", () => {
    const notes = "- Add a booking form\n- Maybe add text reminders\n";
    const project = createProject("  Studio bookings  ", notes);

    expect(project).toMatchObject({
      title: "Studio bookings",
      notes,
      scope: {
        phase: "draft",
        items: [
          { text: "Add a booking form", priority: "must-have", flags: [] },
          { text: "Maybe add text reminders", priority: "must-have", flags: ["vague"] },
        ],
      },
    });
    expect(project.id).not.toBe(createProject("Studio bookings").id);
    expect(new Date(project.createdAt).toISOString()).toBe(project.createdAt);
    if (project.scope.phase !== "draft") throw new Error("Expected a draft");
    expect(new Set(project.scope.items.map((item) => item.id)).size).toBe(2);
  });

  it("allows a new empty draft and rejects a blank title", () => {
    expect(createProject("Studio bookings").scope).toEqual({ phase: "draft", items: [] });
    expect(() => createProject(" \t")).toThrow(/title/i);
  });
});

describe("loadSampleProjects", () => {
  it("adds two distinct, populated examples while preserving user projects", () => {
    const existing = createProject("My project");
    const state = loadSampleProjects({ projects: [existing], samplesLoaded: false });
    const [draft, tracked] = state.projects.slice(1);

    expect(state.samplesLoaded).toBe(true);
    expect(state.projects).toHaveLength(3);
    expect(state.projects[0]).toBe(existing);
    expect(draft.title).not.toBe(tracked.title);
    expect(draft.notes.length).toBeGreaterThan(20);
    expect(draft.scope).toMatchObject({ phase: "draft", items: expect.any(Array) });
    expect(tracked.scope).toMatchObject({
      phase: "locked",
      baseline: expect.arrayContaining([expect.objectContaining({ status: "done" })]),
      addedWork: expect.arrayContaining([expect.objectContaining({ addedAt: expect.any(String) })]),
    });
    expect(loadSampleProjects(state)).toBe(state);
    expect(loadSampleProjects({ projects: [], samplesLoaded: true }).projects).toEqual([]);
  });
});
