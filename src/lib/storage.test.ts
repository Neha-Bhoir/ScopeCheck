import { describe, expect, it, vi } from "vitest";
import { createProject } from "./projects";
import { completeDemoStages, createDemoProjects } from "./pro";
import { addWork, dropItem, lockBaseline } from "./scope";
import { deleteStoredProject, loadProjects, saveProjects, STORAGE_KEY, updateStoredProjects } from "./storage";

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: vi.fn((key: string) => data.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => { data.set(key, value); }),
  };
}

describe("project storage", () => {
  it("migrates legacy priorities in drafts, baselines and added work, and preserves Urgent", () => {
    const storage = memoryStorage();
    const draft = createProject("Draft", "- Add a booking form\n- Add a calendar");
    const baseline = lockBaseline(draft.scope).baseline;
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, samplesLoaded: true, projects: [
      { ...draft, scope: { phase: "draft", items: [{ ...baseline[0], priority: "must-have" }] } },
      { ...draft, id: "locked", scope: { phase: "locked", baseline: [{ ...baseline[1], priority: "urgent" }],
        addedWork: [{ ...baseline[0], addedAt: draft.createdAt, priority: "nice-to-have" }] } },
    ] }));
    const result = loadProjects(storage);
    expect(result).toMatchObject({ ok: true, data: { projects: [
      { scope: { items: [{ priority: "high" }] } },
      { scope: { baseline: [{ priority: "urgent" }], addedWork: [{ priority: "medium" }] } },
    ] } });
    if (!result.ok) throw Error("Expected the legacy workspace to load");
    expect(saveProjects(result.data, storage)).toBe(true);
    expect(storage.getItem(STORAGE_KEY)).not.toMatch(/must-have|nice-to-have/);
  });

  it("deletes any demo stage without reseeding on reload and preserves templates and other projects", () => {
    const storage = memoryStorage();
    const { demoStagesLoaded, ...legacy } = createDemoProjects();
    expect(demoStagesLoaded).toBe(true);
    const upgrade = completeDemoStages(legacy);
    const data = { ...upgrade, templates: [{ id: "saved", name: "Saved", description: "", rows: [{ text: "Keep me" }] }] };
    expect(saveProjects(data, storage)).toBe(true);
    expect(completeDemoStages({ ...legacy, projects: legacy.projects.slice(0, 3) }).projects).toHaveLength(4);

    for (const [index, project] of legacy.projects.entries()) {
      const result = deleteStoredProject(project.id, storage);
      expect(result?.projects.map((project) => project.id)).toEqual(legacy.projects.slice(index + 1).map((project) => project.id));
      expect(result?.templates).toEqual(data.templates);
      expect(loadProjects(storage)).toEqual({ ok: true, data: result });
      if (!result) throw Error("Expected deletion to persist");
      expect(completeDemoStages(result)).toBe(result);
    }
    expect(deleteStoredProject("already deleted", storage)?.projects).toEqual([]);
  });

  it("reports a failed delete without changing the saved project", () => {
    const storage = memoryStorage();
    const project = createProject("Keep me");
    const data = { samplesLoaded: true, projects: [project] };
    expect(saveProjects(data, storage)).toBe(true);
    storage.setItem.mockImplementation(() => { throw Error("Storage denied"); });
    expect(deleteStoredProject(project.id, storage)).toBeNull();
    expect(loadProjects(storage)).toEqual({ ok: true, data });
  });
  it("applies an edit to the latest saved projects so a stale tab cannot discard another tab's work", () => {
    const storage = memoryStorage();
    const first = createProject("First tab");
    const second = createProject("Second tab");
    expect(saveProjects({ projects: [first], samplesLoaded: true }, storage)).toBe(true);
    expect(loadProjects(storage)).toMatchObject({ data: { projects: [first] } });
    expect(saveProjects({ projects: [first, second], samplesLoaded: true }, storage)).toBe(true);

    const updated = updateStoredProjects((latest) => ({
      ...latest,
      projects: latest.projects.map((project) => project.id === first.id ? { ...project, notes: "Updated" } : project),
    }), storage);
    expect(updated).toMatchObject({ projects: [{ ...first, notes: "Updated" }, second] });
    expect(loadProjects(storage)).toEqual({ ok: true, data: updated });
  });
  it("rejects repeated project IDs and repeated item IDs across the baseline and added work", () => {
    const project = createProject("Studio", "- Add a booking form");
    const locked = lockBaseline(project.scope);
    const duplicate = { ...locked.baseline[0], addedAt: project.createdAt };
    const invalid = [
      [project, { ...project, title: "Same project ID" }],
      [{ ...project, scope: { ...locked, addedWork: [duplicate] } }],
    ];

    for (const projects of invalid) {
      const storage = memoryStorage();
      const raw = JSON.stringify({ version: 1, samplesLoaded: true, projects });
      storage.setItem(STORAGE_KEY, raw);
      expect(loadProjects(storage)).toEqual({ ok: false, reason: "invalid" });
      expect(storage.getItem(STORAGE_KEY)).toBe(raw);
    }
  });

  it("preserves the last good save when an invalid snapshot is passed to saveProjects", () => {
    const storage = memoryStorage();
    const project = createProject("Studio");
    const good = { projects: [project], samplesLoaded: true };
    expect(saveProjects(good, storage)).toBe(true);
    const previous = storage.getItem(STORAGE_KEY);

    expect(saveProjects({ ...good, projects: [{ ...project, title: " " }] }, storage)).toBe(false);
    expect(saveProjects({ ...good, projects: [{ ...project, wrappedAt: "2026-12-03T11:00:00Z" }] }, storage)).toBe(false);
    expect(storage.getItem(STORAGE_KEY)).toBe(previous);
    expect(loadProjects(storage)).toEqual({ ok: true, data: good });
  });

  it("rejects unreadable dates that would appear in the project view", () => {
    const project = createProject("Studio", "- Add a booking form");
    const locked = lockBaseline(project.scope);
    const item = { id: "extra", text: "Print schedules", priority: "medium" } as const;
    const invalid = [
      { ...project, createdAt: "not a date" },
      { ...project, scope: locked, wrappedAt: "not a date" },
      { ...project, scope: addWork(locked, item, "not a date") },
    ];

    for (const project of invalid) {
      const storage = memoryStorage();
      const raw = JSON.stringify({ version: 1, samplesLoaded: true, projects: [project] });
      storage.setItem(STORAGE_KEY, raw);
      expect(loadProjects(storage)).toEqual({ ok: false, reason: "invalid" });
      expect(storage.getItem(STORAGE_KEY)).toBe(raw);
    }
  });
  it("persists both samples and their setup flag at first load and never seeds them again", () => {
    const storage = memoryStorage();
    const first = loadProjects(storage);

    expect(first).toMatchObject({ ok: true, data: { projects: [expect.any(Object), expect.any(Object)], samplesLoaded: true } });
    expect(loadProjects(storage)).toEqual(first);
    expect(storage.setItem).toHaveBeenCalledTimes(1);
    expect(saveProjects({ projects: [], samplesLoaded: false }, storage)).toBe(true);
    expect(loadProjects(storage)).toEqual({ ok: true, data: { projects: [], samplesLoaded: true } });
    expect(storage.setItem).toHaveBeenCalledTimes(2);
  });

  it("round-trips drafts and locked work with change history", () => {
    const draft = createProject("Newsletter setup", "- Add a signup form\n- Maybe add preference controls");
    const scope = lockBaseline(draft.scope);
    const added = addWork(scope, { id: "archive", text: "Add archive", priority: "medium" }, draft.createdAt, "Client request");
    const project = { ...draft, id: "locked-project", scope: dropItem(added, "archive", "Deferred"), wrappedAt: "2026-12-03T12:00:00Z" };
    const data = { projects: [draft, project], samplesLoaded: true };
    const storage = memoryStorage();

    expect(saveProjects(data, storage)).toBe(true);
    expect(loadProjects(storage)).toEqual({ ok: true, data });
  });

  it.each([
    "{bad json",
    JSON.stringify({ version: 2, projects: [], samplesLoaded: true }),
    JSON.stringify({ version: 1, projects: [{ scope: { phase: "locked" } }], samplesLoaded: true }),
    JSON.stringify({ version: 1, projects: [{ id: "bad", title: "Bad", notes: "", createdAt: "2026-12-02", scope: { phase: "draft", items: [{ id: "item", text: "Item", priority: "unknown" }] } }], samplesLoaded: true }),
  ])("reports invalid stored data without overwriting it", (payload) => {
    const storage = memoryStorage();
    storage.setItem(STORAGE_KEY, payload);
    storage.setItem.mockClear();

    expect(loadProjects(storage)).toEqual({ ok: false, reason: "invalid" });
    expect(saveProjects({ projects: [], samplesLoaded: false }, storage)).toBe(false);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.getItem(STORAGE_KEY)).toBe(payload);
  });

  it("handles server-side calls and denied browser reads or writes", () => {
    const data = { projects: [], samplesLoaded: false };
    const blockedRead = memoryStorage();
    const blockedWrite = memoryStorage();
    blockedRead.getItem.mockImplementation(() => { throw new Error("Storage denied"); });
    blockedWrite.setItem.mockImplementation(() => { throw new Error("Storage full"); });

    expect(loadProjects()).toEqual({ ok: false, reason: "unavailable" });
    expect(saveProjects(data)).toBe(false);
    expect(loadProjects(blockedRead)).toEqual({ ok: false, reason: "unavailable" });
    expect(loadProjects(blockedWrite)).toEqual({ ok: false, reason: "unavailable" });
    expect(saveProjects(data, blockedWrite)).toBe(false);
  });

  it("uses window.localStorage by default and catches access errors from the browser", () => {
    const storage = memoryStorage();
    try {
      vi.stubGlobal("window", { localStorage: storage });
      expect(loadProjects()).toMatchObject({ ok: true, data: { samplesLoaded: true } });
      expect(storage.setItem).toHaveBeenCalledOnce();

      vi.stubGlobal("window", { get localStorage() { throw new Error("Storage denied"); } });
      expect(loadProjects()).toEqual({ ok: false, reason: "unavailable" });
      expect(saveProjects({ projects: [], samplesLoaded: true })).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
