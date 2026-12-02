"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { createProject, loadSampleProjects, type ProjectData } from "../lib/projects";
import { loadProjects, saveProjects } from "../lib/storage";
import { ProjectOverview } from "./project-overview";

export function Dashboard() {
  const [data, setData] = useState<ProjectData | null>(null);
  const [selectedId, setSelectedId] = useState<string>();
  const [storageNotice, setStorageNotice] = useState("");
  const [formError, setFormError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);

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
    ?? projects.find((project) => project.scope.phase === "locked")
    ?? projects[0];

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
      const next = { ...data, projects: [project, ...data.projects] };
      if (saveProjects(next)) {
        setStorageNotice("");
      } else {
        setStorageNotice("The project could not be saved. It is available for this session only.");
      }
      setData(next);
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
            <button type="button" disabled={!data} onClick={openProjectForm} className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 text-xs font-semibold text-accent hover:bg-soft disabled:opacity-50 sm:px-3">
              <span aria-hidden="true" className="text-base leading-none">+</span> New project
            </button>
          </div>
          {!data && <p role="status" className="text-sm text-muted">Loading projects…</p>}
          <ul className="grid gap-2 min-[26rem]:grid-cols-2 lg:grid-cols-1">
            {projects.map((project) => (
              <li key={project.id} className="min-w-0">
                <button type="button" aria-pressed={selected?.id === project.id} onClick={() => setSelectedId(project.id)} className="flex min-h-19 w-full flex-col justify-center gap-1 rounded-xl border border-line bg-white px-3.5 py-2.5 text-left hover:border-accent/50 aria-pressed:border-accent/45 aria-pressed:bg-soft">
                  <span className="text-sm leading-snug font-semibold [overflow-wrap:anywhere]">{project.title}</span>
                  <span className="text-xs text-muted">{project.scope.phase === "locked" ? "Baseline locked" : "Draft checklist"}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <div className="min-w-0">
          {storageNotice && <p role="status" className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">{storageNotice}</p>}
          {selected && <ProjectOverview key={selected.id} project={selected} />}
          {data && !selected && (
            <section className="rounded-2xl border border-line bg-white p-6 sm:p-9">
              <h2 className="text-2xl font-semibold tracking-tight">No projects yet</h2>
              <p className="mt-2 text-sm text-muted">Create a project to turn your notes into a checklist.</p>
            </section>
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
    </>
  );
}
