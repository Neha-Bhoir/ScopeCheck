"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { applyProjectAction, createProject, isSampleProject, loadSampleProjects, resetSampleProjects, type ProjectAction, type ProjectData } from "../lib/projects";
import { loadProjects, updateStoredProjects } from "../lib/storage";
import { EmptyState } from "./empty-state";
import { ProjectOverview } from "./project-overview";

export function Dashboard() {
  const [data, setData] = useState<ProjectData | null>(null);
  const [selectedId, setSelectedId] = useState<string>();
  const [storageNotice, setStorageNotice] = useState("");
  const [formError, setFormError] = useState("");
  const [resetNotice, setResetNotice] = useState("");
  const [aiEnabled, setAiEnabled] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const resetDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/ai-draft", { signal: controller.signal, cache: "no-store" })
      .then((response) => response.ok ? response.json() : null)
      .then((status) => { if (!controller.signal.aborted) setAiEnabled(status?.enabled === true); })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const result = loadProjects();
    if (result.ok) {
      setData(result.data);
      return;
    }
    setData(loadSampleProjects({ projects: [], samplesLoaded: false }));
    setStorageNotice(result.reason === "invalid"
      ? "Saved projects could not be read. Changes are available for this session only."
      : "Browser storage is unavailable. Changes are available for this session only.");
  }, []);

  const projects = data?.projects ?? [];
  const selected = projects.find((project) => project.id === selectedId)
    ?? projects.find((project) => !isSampleProject(project.id))
    ?? projects.find((project) => project.scope.phase === "locked")
    ?? projects[0];

  function persist(update: (current: ProjectData) => ProjectData) {
    if (!data) return false;
    const saved = storageNotice ? null : updateStoredProjects(update);
    setData(saved ?? update(data));
    setStorageNotice(saved ? "" : "Changes could not be saved. They are available for this session only.");
    return Boolean(saved);
  }

  function confirmSampleReset() {
    if (!data) return;
    const saved = persist(resetSampleProjects);
    setResetNotice(saved ? "Sample projects reset." : "Samples reset for this session.");
    resetDialog.current?.close();
  }

  function runAction(id: string, action: ProjectAction): string | undefined {
    if (!data) return "This project could not be found.";

    try {
      persist((current) => {
        const project = current.projects.find((entry) => entry.id === id);
        if (!project) throw new Error("This project could not be found.");

        const updated = applyProjectAction(project, action);
        return { ...current, projects: current.projects.map((entry) => entry.id === id ? updated : entry) };
      });
    } catch (error) {
      return error instanceof Error ? error.message : "This change could not be made.";
    }
  }

  function submitProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data) return;

    const form = event.currentTarget;
    const fields = new FormData(form);
    const title = String(fields.get("title") ?? "").trim();
    if (!title) {
      setFormError("Enter a project name.");
      return;
    }

    try {
      const project = createProject(title, String(fields.get("notes") ?? ""));
      persist((current) => ({ ...current, projects: [project, ...current.projects] }));
      setSelectedId(project.id);
      setFormError("");
      form.reset();
      dialog.current?.close();
    } catch {
      setFormError("The project could not be created. Try again.");
    }
  }

  function openProjectForm() {
    setFormError("");
    dialog.current?.showModal();
  }

  return (
    <>
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex min-h-16 max-w-[90rem] items-center justify-between gap-4 px-5 sm:px-8 lg:px-12">
          <div className="flex items-center gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-lg font-semibold text-white" aria-hidden="true">✓</span>
            <h1 className="text-lg font-bold tracking-tight">ScopeCheck</h1>
          </div>
          {data && !storageNotice && (
            <p className="flex items-center gap-2 text-xs font-medium text-muted sm:text-sm">
              <span className="size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
              Saved in this browser
            </p>
          )}
        </div>
      </header>

      <main className="mx-auto grid max-w-[90rem] gap-8 px-5 py-7 sm:px-8 sm:py-9 lg:grid-cols-[15.5rem_minmax(0,1fr)] lg:gap-10 lg:px-12 lg:py-11 xl:gap-14">
        <section aria-labelledby="projects-heading" className="min-w-0 lg:border-r lg:border-line lg:pr-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 id="projects-heading" className="text-base font-semibold">Projects</h2>
            <button type="button" disabled={!data} onClick={openProjectForm} className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg bg-accent px-2.5 text-xs font-semibold text-white hover:bg-ink disabled:opacity-50 sm:px-3">
              Start a project
            </button>
          </div>
          {!data && <p role="status" className="text-sm text-muted">Loading projects…</p>}
          <ul className="grid gap-2 min-[26rem]:grid-cols-2 lg:grid-cols-1">
            {projects.map((project) => (
              <li key={project.id} className="min-w-0">
                <button type="button" aria-pressed={selected?.id === project.id} onClick={() => setSelectedId(project.id)} className="flex min-h-19 w-full flex-col justify-center gap-1 rounded-xl border border-line bg-white px-3.5 py-2.5 text-left hover:border-accent/50 aria-pressed:border-accent/45 aria-pressed:bg-soft">
                  <span className="text-sm leading-snug font-semibold [overflow-wrap:anywhere]">{project.title}</span>
                  {isSampleProject(project.id) && <span className="text-xs font-semibold text-accent">Sample</span>}
                  <span className="text-xs text-muted">{project.wrappedAt ? "Wrapped up" : project.scope.phase === "locked" ? "Baseline locked" : "Draft checklist"}</span>
                </button>
              </li>
            ))}
          </ul>
          {data && (
            <div className="mt-4 border-t border-line pt-3">
              <details className="text-xs text-muted">
                <summary className="cursor-pointer rounded-lg px-2 py-2 font-semibold">Sample options</summary>
                <button type="button" onClick={() => { setResetNotice(""); resetDialog.current?.showModal(); }} className="min-h-10 rounded-lg px-2 text-left font-semibold text-accent hover:bg-soft">Reset sample projects</button>
              </details>
              {resetNotice && <p role="status" className="px-2 text-xs text-muted">{resetNotice}</p>}
            </div>
          )}
        </section>

        <div className="min-w-0">
          {storageNotice && <p role="status" className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">{storageNotice}</p>}
          {selected && <ProjectOverview key={selected.id} project={selected} aiEnabled={aiEnabled} onAction={(action) => runAction(selected.id, action)} />}
          {data && !selected && (
            <EmptyState title="No projects yet" description="Start a project to turn requirements from chat or email into a checklist.">
              <button type="button" onClick={openProjectForm} className="min-h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-ink">Create a project</button>
            </EmptyState>
          )}
        </div>
      </main>

      <dialog ref={dialog} aria-labelledby="new-project-heading" onClose={() => setFormError("")} className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-line bg-white p-5 text-ink shadow-xl backdrop:bg-ink/35 sm:p-7">
        <form onSubmit={submitProject} className="space-y-5">
          <h2 id="new-project-heading" className="text-2xl font-semibold tracking-tight">New project</h2>
          <label className="block text-sm font-semibold">
            Project name
            <input name="title" required className="mt-2 block min-h-11 w-full rounded-lg border border-line px-3 py-2 font-normal" />
          </label>
          <label className="block text-sm font-semibold">
            Requirements notes <span className="font-normal text-muted">(optional)</span>
            <textarea name="notes" rows={5} className="mt-2 block w-full rounded-lg border border-line px-3 py-2 font-normal" />
          </label>
          {formError && <p role="alert" className="text-sm text-red-800">{formError}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => dialog.current?.close()} className="min-h-11 rounded-lg px-4 text-sm font-semibold text-muted hover:bg-canvas">Cancel</button>
            <button type="submit" className="min-h-11 rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-ink">Create project</button>
          </div>
        </form>
      </dialog>

      <dialog ref={resetDialog} aria-labelledby="reset-samples-heading" className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-line bg-white p-5 text-ink shadow-xl backdrop:bg-ink/35 sm:p-7">
        <h2 id="reset-samples-heading" className="text-2xl font-semibold tracking-tight">Reset sample projects?</h2>
        <p className="mt-3 text-sm leading-relaxed text-muted">Restore the two samples to their starting state. Your other projects are kept.</p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" onClick={() => resetDialog.current?.close()} className="min-h-11 rounded-lg px-4 text-sm font-semibold text-muted hover:bg-canvas">Cancel</button>
          <button type="button" onClick={confirmSampleReset} className="min-h-11 rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-ink">Reset samples</button>
        </div>
      </dialog>
    </>
  );
}
