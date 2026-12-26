import { expect, it, vi } from "vitest";
import { createProject, type ProjectData } from "./projects";
import { lockBaseline, setItemStatus } from "./scope";
import { saveProjects } from "./storage";
import { preserveBase, startSync } from "./sync-client";
import { emptyWorkspace } from "./workspace-sync";

it("saves on mobile background and restores checks and deletions across devices without manual sync", async () => {
  let remote = emptyWorkspace, revision = 0;
  const events = new EventTarget();
  const page = Object.assign(new EventTarget(), { hidden: false });
  vi.stubGlobal("window", Object.assign(events, { setTimeout, clearTimeout, setInterval, clearInterval }));
  vi.stubGlobal("document", page);
  vi.stubGlobal("navigator", { onLine: true });
  const api = vi.fn(async (_url: string, init: RequestInit) => {
    const input = JSON.parse(String(init.body));
    if (!input.data) return Response.json({ revision, data: input.known === revision ? null : remote });
    if (input.revision !== revision) return new Response(null, { status: 409 });
    remote = input.data;
    return Response.json({ revision: ++revision });
  });
  vi.stubGlobal("fetch", api);
  function device() {
    let raw: string | null = null;
    let view: ProjectData | undefined;
    const store = { getItem: () => raw, setItem: (_: string, next: string) => { raw = preserveBase(raw, next); } };
    const client = startSync("test", store, value => { view = value; }, () => {});
    return {
      view: () => view!, stop: client.stop,
      edit(data: ProjectData) { expect(saveProjects(data, store)).toBe(true); client.schedule(); },
    };
  }
  const phone = device();
  const desktop = device();
  try {
    await vi.waitFor(() => expect([phone.view(), desktop.view()]).toEqual([emptyWorkspace, emptyWorkspace]));
    const draft = createProject("Store", "Design homepage");
    const project = { ...draft, scope: lockBaseline(draft.scope) };
    phone.edit({ ...emptyWorkspace, projects: [project] });
    page.hidden = true;
    page.dispatchEvent(new Event("visibilitychange"));
    await vi.waitFor(() => expect(revision).toBe(1), { timeout: 200 });
    page.hidden = false;
    events.dispatchEvent(new Event("focus"));
    await vi.waitFor(() => expect(desktop.view().projects).toEqual([project]));
    const done = { ...project, scope: setItemStatus(project.scope, project.scope.baseline[0].id, "done") };
    phone.edit({ ...emptyWorkspace, projects: [done] });
    await vi.waitFor(() => expect(remote.projects).toEqual([done]));
    events.dispatchEvent(new Event("focus"));
    await vi.waitFor(() => expect(desktop.view().projects).toEqual([done]));
    const fresh = device();
    try {
      await vi.waitFor(() => expect(fresh.view().projects).toEqual([done]));
    } finally {
      fresh.stop();
    }
    desktop.edit(emptyWorkspace);
    await vi.waitFor(() => expect(remote.projects).toEqual([]));
    page.dispatchEvent(new Event("visibilitychange"));
    await vi.waitFor(() => expect(phone.view().projects).toEqual([]));
  } finally {
    phone.stop();
    desktop.stop();
    vi.unstubAllGlobals();
  }
});
