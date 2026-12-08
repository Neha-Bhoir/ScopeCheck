import { useRef, useState, type FormEvent } from "react";
import { Plus, X } from "lucide-react";
import type { Project, ProjectAction } from "../lib/projects";
import { priorityLabels, scopePriorities } from "../lib/scope";
import { createCustomTemplate, createInboxChange, templateRowLimit, type CustomTemplate } from "../lib/workspace-ux";

function field(form: FormData, name: string) {
  return String(form.get(name) ?? "");
}

export function TemplateDialog({ onSave }: { onSave: (template: CustomTemplate) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const nextRow = useRef(1);
  const [rows, setRows] = useState([0]);
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    try {
      onSave(createCustomTemplate({
        name: field(fields, "name"), description: field(fields, "description"),
        rows: rows.map((id) => ({ text: field(fields, `text-${id}`), hours: field(fields, `hours-${id}`) })),
      }, crypto.randomUUID()));
      dialog.current?.close();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save the template.");
    }
  }

  return <>
    <button type="button" className="pro-button" onClick={() => {
      form.current?.reset();
      setRows([0]);
      setError("");
      dialog.current?.showModal();
    }}><Plus size={16} /> Create template</button>
    <dialog ref={dialog} className="pro-dialog" aria-labelledby="template-dialog-title">
      <form ref={form} onSubmit={submit} className="pro-form">
        <h2 id="template-dialog-title">Create template</h2>
        <label>Template name<input name="name" required maxLength={160} /></label>
        <label>Description<textarea name="description" rows={3} maxLength={500} /></label>
        <fieldset className="pro-template-lines">
          <legend>Checklist lines</legend>
          {rows.map((id, index) => <div className="pro-template-line" key={id}>
            <label>Line {index + 1}<input name={`text-${id}`} maxLength={300} /></label>
            <label>Hours (optional)<input type="number" name={`hours-${id}`} min="0.01" max="10000" step="0.01" /></label>
            <button type="button" className="pro-button secondary" disabled={rows.length === 1} aria-label={`Remove line ${index + 1}`} onClick={() => setRows(rows.filter((row) => row !== id))}><X size={15} /></button>
          </div>)}
        </fieldset>
        <div><button type="button" className="pro-button secondary" disabled={rows.length >= templateRowLimit} onClick={() => {
          const id = nextRow.current++;
          setRows([...rows, id]);
        }}><Plus size={15} /> Add checklist line</button></div>
        {error && <p role="alert" className="pro-error">{error}</p>}
        <div className="pro-actions"><button type="button" className="pro-button secondary" onClick={() => dialog.current?.close()}>Cancel</button><button className="pro-button">Save template</button></div>
      </form>
    </dialog>
  </>;
}

export function ChangeDialog({ projects, onCreate }: {
  projects: readonly Project[];
  onCreate: (projectId: string, action: Extract<ProjectAction, { type: "add-work" }>) => string | undefined;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [error, setError] = useState("");
  const eligible = projects.filter((project) => project.scope.phase === "locked" && !project.wrappedAt);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const projectId = field(fields, "project");
    try {
      if (!eligible.some((project) => project.id === projectId)) throw Error("Choose an active project with a locked baseline.");
      const now = new Date().toISOString();
      const action = createInboxChange({ title: field(fields, "title"), priority: field(fields, "priority"),
        hours: field(fields, "hours"), reason: field(fields, "reason") }, crypto.randomUUID(), now);
      const failure = onCreate(projectId, action);
      if (failure) throw Error(failure);
      dialog.current?.close();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not create the change request.");
    }
  }

  return <>
    <button type="button" className="pro-button" disabled={!eligible.length} onClick={() => {
      form.current?.reset();
      setError("");
      dialog.current?.showModal();
    }}><Plus size={16} /> New change request</button>
    <dialog ref={dialog} className="pro-dialog" aria-labelledby="change-dialog-title">
      <form ref={form} onSubmit={submit} className="pro-form">
        <h2 id="change-dialog-title">New change request</h2>
        <label>Project<select name="project" defaultValue="" required><option value="" disabled>Select a project</option>{eligible.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}</select></label>
        <label>Change title<input name="title" required maxLength={300} /></label>
        <div className="pro-form-columns">
          <label>Priority<select name="priority" defaultValue="high">{scopePriorities.map((priority) => <option key={priority} value={priority}>{priorityLabels[priority]}</option>)}</select></label>
          <label>Estimated hours<input name="hours" type="number" min="0.01" max="10000" step="0.01" required /></label>
        </div>
        <label>Reason<textarea name="reason" rows={3} required maxLength={500} /></label>
        {error && <p role="alert" className="pro-error">{error}</p>}
        <div className="pro-actions"><button type="button" className="pro-button secondary" onClick={() => dialog.current?.close()}>Cancel</button><button className="pro-button">Create change request</button></div>
      </form>
    </dialog>
  </>;
}
