import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Project, ProjectAction } from "../lib/projects";
import { isScopePriority, priorityLabels, scopePriorities, type ScopeItemInput } from "../lib/scope";
import { estimate, projectTracking, projectVitals } from "../lib/pro";

export type WorkspaceDialogState =
  | { type: "generate-draft" | "lock" | "wrap-up" | "add-draft-item" | "add-work" | "delete-project" | "manual-checklist" }
  | { type: "edit-draft-item" | "drop-item"; item: ScopeItemInput };

const titles = {
  "generate-draft": "Replace draft checklist?",
  lock: "Lock the baseline?",
  "wrap-up": "Wrap up project?",
  "add-draft-item": "Add checklist item",
  "add-work": "Add work",
  "edit-draft-item": "Edit checklist item",
  "drop-item": "Drop item?",
  "delete-project": "Delete project?",
  "manual-checklist": "Manual checklist",
};

const submitLabels = {
  "generate-draft": "Replace draft",
  lock: "Confirm lock",
  "wrap-up": "Confirm wrap-up",
  "add-draft-item": "Add item",
  "add-work": "Add work",
  "edit-draft-item": "Save item",
  "drop-item": "Drop item",
  "delete-project": "Delete project",
  "manual-checklist": "Add item",
};

const fieldClass = "mt-2 block min-h-11 w-full rounded-lg border border-line bg-white px-3 py-2 font-normal";

function WrapUpWarning({ scope }: { scope: Project["scope"] }) {
  if (scope.phase !== "locked") return null;

  const groups = [
    { title: "Original scope", items: scope.baseline.filter((item) => item.status === "open") },
    { title: "Added work", items: scope.addedWork.filter((item) => item.status === "open") },
  ];
  const count = groups[0].items.length + groups[1].items.length;

  return count ? (
    <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
      <p className="font-semibold">{count === 1 ? "1 open item will count as missed." : `${count} open items will count as missed.`}</p>
      {groups.filter(({ items }) => items.length > 0).map(({ title, items }) => (
        <div key={title}>
          <p className="font-semibold">{title}</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {items.map((item) => <li key={item.id} className="[overflow-wrap:anywhere]">{item.text}</li>)}
          </ul>
        </div>
      ))}
    </div>
  ) : <p className="text-sm text-muted">There are no open items.</p>;
}

export function WorkspaceDialog({ state, project, onAction, onDelete, onClose, pro = false }: {
  state: WorkspaceDialogState;
  project: Project;
  onAction: (action: ProjectAction) => string | undefined;
  onDelete: () => string | undefined;
  onClose: () => void;
  pro?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [added, setAdded] = useState(0);
  const [error, setError] = useState("");
  const manual = state.type === "manual-checklist";
  const isItemForm = manual || state.type === "add-draft-item" || state.type === "edit-draft-item" || state.type === "add-work";
  const item = "item" in state ? state.item : undefined;

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  function dismiss() {
    ref.current?.close();
    onClose();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state.type === "delete-project") {
      const failure = onDelete();
      if (failure) setError(failure);
      else dismiss();
      return;
    }
    const fields = new FormData(event.currentTarget);
    const text = String(fields.get("text") ?? "");
    const reason = String(fields.get("reason") ?? "");
    const selectedPriority = fields.get("priority");
    const priority = isScopePriority(selectedPriority) ? selectedPriority : "high";
    const at = new Date().toISOString();
    let hours: number | undefined;
    if (pro && isItemForm && (state.type === "add-work" || String(fields.get("hours") ?? "").trim())) {
      try { hours = estimate(fields.get("hours")); }
      catch (error) { setError(error instanceof Error ? error.message : "Enter valid estimated hours."); return; }
    }
    let action: ProjectAction;

    switch (state.type) {
      case "manual-checklist":
      case "add-draft-item":
        action = { type: "add-draft-item", id: crypto.randomUUID(), text, priority, hours };
        break;
      case "edit-draft-item":
        action = { type: state.type, id: state.item.id, text, priority, hours };
        break;
      case "add-work":
        action = { type: state.type, id: crypto.randomUUID(), text, priority, reason, at, hours };
        break;
      case "drop-item":
        action = { type: state.type, id: state.item.id, reason };
        break;
      case "wrap-up":
        action = { type: state.type, at };
        break;
      default:
        action = { type: state.type };
    }

    const failure = onAction(action);
    if (failure) setError(failure);
    else if (manual) {
      event.currentTarget.reset();
      event.currentTarget.querySelector<HTMLInputElement>('input[name="text"]')?.focus();
      setError("");
      setAdded((count) => count + 1);
    } else dismiss();
  }

  return (
    <dialog ref={ref} aria-labelledby="workspace-dialog-heading" onCancel={(event) => { event.preventDefault(); dismiss(); }} className={manual ? "pro-dialog manual-checklist-dialog" : "m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-line bg-white p-5 text-ink shadow-xl backdrop:bg-ink/35 sm:p-7"}>
      <form onSubmit={submit} className={manual ? "space-y-3" : "space-y-5"}>
        <h2 id="workspace-dialog-heading" className="text-2xl font-semibold tracking-tight">{titles[state.type]}</h2>
        {state.type === "delete-project" && <p className="text-sm text-muted [overflow-wrap:anywhere]">Delete <strong>{project.title}</strong> and its checklist, notes, and scope history? This action is permanent.</p>}
        {state.type === "generate-draft" && <p className="text-sm text-muted">Generating a new checklist will replace the current draft and its edits.</p>}
        {state.type === "lock" && <p className="text-sm text-muted">Locking fixes the original wording, priorities, and set of items. You can still update completion and record changes.</p>}
        {state.type === "lock" && project.scope.phase === "draft" && <div className="space-y-2 text-sm"><p>{project.scope.items.length} items · {projectVitals(project).lockedHours} estimated hours</p>{projectVitals(project).risks > 0 && <p className="rounded-lg bg-amber-50 p-3 text-amber-950">{projectVitals(project).risks} items have vague wording or conflicts. Review them before confirming.</p>}</div>}
        {state.type === "wrap-up" && <>
          <WrapUpWarning scope={project.scope} />
          <p className="text-sm text-muted">Confirm to save the final status and unlock the exports.</p>
        </>}
        {manual && <p className="text-sm text-muted">Add one requirement at a time. Each item saves to the draft immediately.</p>}
        {isItemForm && <>
          <label className="block text-sm font-semibold">
            Item wording
            {manual ? <input name="text" required placeholder="e.g. Add a booking form" className={fieldClass} /> :
              <textarea name="text" required rows={3} defaultValue={item?.text} className={fieldClass} />}
          </label>
          <label className="block text-sm font-semibold">
            Priority
            <span className="priority-select-field">
              <select name="priority" defaultValue={item?.priority ?? "high"} className={fieldClass + " priority-select"}>
                {scopePriorities.map((priority) => <option key={priority} value={priority}>{priorityLabels[priority]}</option>)}
              </select>
              <ChevronDown size={16} aria-hidden="true" />
            </span>
          </label>
          {pro && <label className="block text-sm font-semibold">Estimated hours {state.type !== "add-work" && "(optional)"}<input name="hours" type="number" min="0.01" step="0.01" max="10000" required={state.type === "add-work"} defaultValue={item ? projectTracking(project).hours[item.id] : undefined} className={fieldClass} /></label>}
        </>}
        {state.type === "drop-item" && <p className="text-sm text-muted [overflow-wrap:anywhere]">{state.item.text}</p>}
        {(state.type === "add-work" || state.type === "drop-item") && (
          <label className="block text-sm font-semibold">
            Reason {state.type === "add-work" && <span className="font-normal text-muted">(optional)</span>}
            <textarea name="reason" rows={2} required={state.type === "drop-item"} className={fieldClass} />
          </label>
        )}
        {manual && added > 0 && <p role="status" className="text-sm text-muted">{added} {added === 1 ? "item" : "items"} added</p>}
        {error && <p role="alert" className="pro-error">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={dismiss} className="min-h-11 rounded-lg px-4 text-sm font-semibold text-muted hover:bg-canvas">{manual ? "Done" : "Cancel"}</button>
          <button type="submit" className={state.type === "delete-project" ? "pro-button pro-delete-confirm" : "min-h-11 rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-ink"}>{submitLabels[state.type]}</button>
        </div>
      </form>
    </dialog>
  );
}
