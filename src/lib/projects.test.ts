import { describe, expect, it } from "vitest";
import { applyProjectAction, createProject, loadSampleProjects, resetSampleProjects } from "./projects";

describe("createProject", () => {
  it("keeps the source notes and drafts open work with priorities and review flags", () => {
    const notes = "- Add a booking form\n- Maybe add text reminders later\n";
    const project = createProject("  Studio bookings  ", notes);

    expect(project).toMatchObject({
      title: "Studio bookings",
      notes,
      scope: {
        phase: "draft",
        items: [
          { text: "Add a booking form", priority: "must-have", flags: [] },
          { text: "Maybe add text reminders later", priority: "nice-to-have", flags: ["vague"] },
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

describe("workspace actions", () => {
  it("keeps the saved notes when locking after removing every draft item is rejected", () => {
    const notes = "- Add a booking form";
    const project = createProject("Studio", notes);
    if (project.scope.phase !== "draft") throw new Error("Expected draft");
    const empty = applyProjectAction(project, { type: "remove-draft-item", id: project.scope.items[0].id });
    expect(() => applyProjectAction(empty, { type: "lock" })).toThrow(/empty/i);
    expect(empty).toMatchObject({ notes, scope: { phase: "draft", items: [] } });
  });

  it("saves the raw notes independently and only replaces the draft on generation", () => {
    const project = createProject("Client portal", "- Build the login page");
    const notes = "\n- Publish the help page\n- Publish the help page\n- Maybe add a FAQ\n";
    const updated = applyProjectAction(project, { type: "save-notes", notes });
    expect(updated.notes).toBe(notes);
    expect(updated.scope).toBe(project.scope);

    const generated = applyProjectAction(updated, { type: "generate-draft" });
    expect(generated.scope).toMatchObject({ items: [
      { text: "Publish the help page", flags: [] },
      { text: "Maybe add a FAQ", flags: ["vague"] },
    ] });
    expect(generated.notes).toBe(notes);
    const blank = applyProjectAction(updated, { type: "save-notes", notes: " \n\u200B\u2060" });
    expect(() => applyProjectAction(blank, { type: "generate-draft" })).toThrow(/notes/i);
    const markers = applyProjectAction(updated, { type: "save-notes", notes: "-\n•" });
    expect(() => applyProjectAction(markers, { type: "generate-draft" })).toThrow(/checklist/i);
    expect(markers.scope).toBe(project.scope);
  });

  it("adds, edits and removes draft items and refreshes both sides of any conflict", () => {
    const project = createProject("Notifications", "- Enable reminders\n- Disable reminders");
    if (project.scope.phase !== "draft") throw new Error("Expected draft");
    const [enable, disable] = project.scope.items;
    const revised = applyProjectAction(project, {
      type: "edit-draft-item", id: disable.id, text: " Disable marketing emails ", priority: "nice-to-have",
    });
    expect(revised.scope).toMatchObject({ items: [
      { id: enable.id, text: "Enable reminders", flags: [] },
      { id: disable.id, text: "Disable marketing emails", priority: "nice-to-have", flags: [] },
    ] });

    const withDuplicate = applyProjectAction(revised, {
      type: "add-draft-item", id: "new", text: "Enable reminders", priority: "must-have",
    });
    const removed = applyProjectAction(withDuplicate, { type: "remove-draft-item", id: "new" });
    expect(removed).toEqual(revised);
    expect(() => applyProjectAction(revised, {
      type: "edit-draft-item", id: enable.id, text: " ", priority: "must-have",
    })).toThrow(/wording/i);
  });

  it("locks the edited wording and tracks later changes until wrap-up", () => {
    const project = createProject("Client portal", "- Publish the help page");
    if (project.scope.phase !== "draft") throw new Error("Expected draft");
    const [{ id }] = project.scope.items;
    expect(() => applyProjectAction(project, { type: "wrap-up", at: "2026-12-03T12:00:00Z" })).toThrow(/lock/i);
    expect(() => applyProjectAction(createProject("Empty"), { type: "lock" })).toThrow(/empty/i);
    const locked = applyProjectAction(project, { type: "lock" });
    expect(() => applyProjectAction(locked, { type: "remove-draft-item", id })).toThrow(/locked/i);
    const done = applyProjectAction(locked, { type: "set-status", id, status: "done" });
    const reopened = applyProjectAction(done, { type: "set-status", id, status: "open" });
    const added = applyProjectAction(reopened, {
      type: "add-work", id: "export", text: "Export a CSV", priority: "nice-to-have",
      at: "2026-12-03T10:00:00Z", reason: "Support request",
    });
    expect(() => applyProjectAction(added, { type: "drop-item", id: "export", reason: " " })).toThrow(/reason/i);
    const dropped = applyProjectAction(added, { type: "drop-item", id: "export", reason: "Deferred" });
    const wrapped = applyProjectAction(dropped, { type: "wrap-up", at: "2026-12-03T12:00:00Z" });

    expect(wrapped.wrappedAt).toBe("2026-12-03T12:00:00Z");
    expect(wrapped.scope).toBe(dropped.scope);
    expect(wrapped.scope).toMatchObject({
      baseline: [{ id, text: "Publish the help page", status: "open" }],
      addedWork: [{ id: "export", status: "dropped", dropReason: "Deferred", additionReason: "Support request" }],
    });
    expect(() => applyProjectAction(wrapped, { type: "set-status", id, status: "done" })).toThrow(/wrapped up/i);
  });
});

describe("resetSampleProjects", () => {
  it("restores the two samples without changing user projects or clearing the setup flag", () => {
    const custom = createProject("Customer portal");
    const initial = loadSampleProjects({ projects: [custom], samplesLoaded: false });
    const [first, second] = initial.projects.slice(1);
    const changed = { ...second, title: "Changed sample", wrappedAt: "2026-12-03T12:00:00Z" };
    const state = resetSampleProjects({ projects: [changed, custom], samplesLoaded: true });

    expect(state).toEqual(initial);
    expect(state.projects[0]).toBe(custom);
    expect(state.projects.slice(1)).toEqual([first, second]);
    expect(resetSampleProjects(state)).toEqual(state);
    expect(resetSampleProjects({ projects: [], samplesLoaded: true }).projects).toHaveLength(2);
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
