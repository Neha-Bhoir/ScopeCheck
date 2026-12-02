import { describe, expect, it, vi } from "vitest";
import { createProject } from "./projects";
import { addWork, dropItem, lockBaseline } from "./scope";
import { loadProjects, saveProjects, STORAGE_KEY } from "./storage";

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: vi.fn((key: string) => data.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => { data.set(key, value); }),
  };
}

describe("project storage", () => {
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
    const added = addWork(scope, { id: "archive", text: "Add archive", priority: "nice-to-have" }, draft.createdAt, "Client request");
    const project = { ...draft, id: "locked-project", scope: dropItem(added, "archive", "Deferred") };
    const data = { projects: [draft, project], samplesLoaded: true };
    const storage = memoryStorage();

    expect(saveProjects(data, storage)).toBe(true);
    expect(loadProjects(storage)).toEqual({ ok: true, data });
  });

  it.each([
    "{bad json",
    JSON.stringify({ version: 2, projects: [], samplesLoaded: true }),
    JSON.stringify({ version: 1, projects: [{ scope: { phase: "locked" } }], samplesLoaded: true }),
    JSON.stringify({ version: 1, projects: [{ id: "bad", title: "Bad", notes: "", createdAt: "2026-12-02", scope: { phase: "draft", items: [{ id: "item", text: "Item", priority: "urgent" }] } }], samplesLoaded: true }),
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
