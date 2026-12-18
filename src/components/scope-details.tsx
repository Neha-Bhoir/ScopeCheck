import { useRef, useState, type FormEvent } from "react";
import { clarifyWording, currencies, scopeDiff, scopeImpact, type Currency } from "../lib/advanced-scope";
import type { Project, ProjectAction } from "../lib/projects";
import { CalendarDays } from "lucide-react";

export function DeliveryDateSetting({ project, onAction }: { project: Project; onAction: (action: ProjectAction) => string | undefined }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [date, setDate] = useState("");
  const formatted = project.deliveryDate
    ? new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(project.deliveryDate + "T00:00:00Z"))
    : null;
  if (project.wrappedAt) return formatted ? <span className="pro-muted">Delivery date · {formatted}</span> : null;
  return <>
    <button type="button" className="pro-button secondary" onClick={() => {
      setError(""); setDate(project.deliveryDate ?? ""); dialog.current?.showModal();
    }}><CalendarDays size={16} aria-hidden="true" /> {formatted ?? "Set delivery date"}</button>
    <dialog ref={dialog} className="pro-dialog" aria-labelledby="delivery-date-title">
      <form className="pro-form" onSubmit={(event) => {
        event.preventDefault();
        const failure = onAction({ type: "set-delivery-date", date: date || null });
        if (failure) setError(failure);
        else dialog.current?.close();
      }}>
        <h2 id="delivery-date-title">Delivery date</h2>
        <label>Delivery date (optional)<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
        <p className="pro-muted">Get a reminder up to two days before delivery if work is still open. Leave the date empty to turn off reminders.</p>
        {error && <p role="alert" className="pro-error">{error}</p>}
        <div className="pro-actions justify-end">
          <button type="button" className="pro-button secondary" onClick={() => dialog.current?.close()}>Cancel</button>
          {date && <button type="button" className="pro-button secondary" onClick={() => setDate("")}>Clear date</button>}
          <button type="submit" className="pro-button">Save date</button>
        </div>
      </form>
    </dialog>
  </>;
}

export function ScopeSettings({ project, onAction }: { project: Project; onAction: (action: ProjectAction) => string | undefined }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const rate = String(fields.get("rate") ?? "").trim();
    const error = onAction({ type: "set-scope-rate", hourlyRate: rate ? Number(rate) : null, currency: fields.get("currency") as Currency });
    if (error) setError(error);
    else { dialog.current?.close(); setRevision((value) => value + 1); }
  }
  return <>
    <button type="button" className="pro-button secondary" onClick={() => { setError(""); dialog.current?.showModal(); }}>Project settings</button>
    <dialog ref={dialog} className="pro-dialog" aria-labelledby="scope-settings-title">
      <form key={revision} onSubmit={submit} className="pro-form">
        <h2 id="scope-settings-title">Project settings</h2>
        <label>Hourly rate (optional)<input name="rate" type="number" step="0.01" min="0" max="1000000" defaultValue={project.scopeDetails?.hourlyRate} /></label>
        <label>Currency<select name="currency" defaultValue={project.scopeDetails?.currency ?? "USD"}>{currencies.map((currency) => <option key={currency}>{currency}</option>)}</select></label>
        <p className="pro-muted">Leave the rate empty to show hours and estimated days without a cost. One working day is eight hours.</p>
        {error && <p role="alert" className="pro-error">{error}</p>}
        <div className="pro-actions"><button type="button" className="pro-button secondary" onClick={() => { dialog.current?.close(); setRevision((value) => value + 1); }}>Cancel</button><button className="pro-button">Save settings</button></div>
      </form>
    </dialog>
  </>;
}

export function ImpactSummary({ project }: { project: Project }) {
  const impact = scopeImpact(project);
  const cost = impact.cost === null ? "Set an hourly rate" : `+${new Intl.NumberFormat(undefined, { style: "currency", currency: impact.currency }).format(impact.cost)}`;
  return <section className="pro-card pro-impact" aria-label="Active scope impact"><div><h3>Active scope impact</h3><p className="pro-muted">Extra work still in scope · eight hours per working day</p></div><dl><div><dt>Added hours</dt><dd>+{impact.addedHours} hrs</dd></div><div><dt>Estimated delay</dt><dd>+{impact.days} {impact.days === 1 ? "day" : "days"}</dd></div><div><dt>Estimated cost</dt><dd>{cost}</dd></div></dl></section>;
}

export function BeforeAfterDiff({ project }: { project: Project }) {
  if (project.scope.phase === "draft") return <section className="pro-card"><h3>No locked baseline yet</h3><p className="pro-muted">Lock the approved checklist to compare it with later changes.</p></section>;
  const diff = scopeDiff(project);
  const added = new Set(diff.added.map(({ item }) => item.id));
  const changes = [...diff.removed.map((item) => ({ item, label: "Dropped" })), ...diff.added.filter(({ item }) => item.status === "dropped").map(({ item, decision }) => ({ item, label: decision === "deferred" ? "Phase 2" : "Dropped" }))];
  return <div className="pro-diff">
    <section className="pro-card"><h3>Before · Locked baseline</h3><ol>{diff.before.map((item) => <li key={item.id}>{item.text}</li>)}</ol></section>
    <section className="pro-card"><h3>After · Current scope</h3>{diff.after.length ? <ol>{diff.after.map((item) => <li key={item.id}>{item.text}{added.has(item.id) && <span className="pro-health-badge" data-tone="healthy">Added</span>}</li>)}</ol> : <p className="pro-muted">No items remain in scope.</p>}</section>
    {changes.length > 0 && <section className="pro-card pro-diff-history"><h3>Dropped and deferred</h3><ul>{changes.map(({ item, label }) => <li key={item.id}><div>{item.text}<p className="pro-muted">{item.dropReason}</p></div><span className="pro-health-badge" data-tone="neutral">{label}</span></li>)}</ul></section>}
  </div>;
}

export function ClarifyButton({ text, onEdit }: { text: string; onEdit?: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return <>
    <button type="button" className="pro-control min-h-8 rounded-md px-2 font-semibold" onClick={() => dialog.current?.showModal()}>Clarify wording</button>
    <dialog ref={dialog} className="pro-dialog" aria-label="Clarify wording"><h2>Clarify wording</h2><p className="pro-muted break-words">{text}</p>
      <ul className="mt-3 list-disc space-y-2 pl-5">{clarifyWording(text).map((question) => <li key={question}>{question}</li>)}</ul>
      <div className="pro-actions"><button type="button" className="pro-button secondary" onClick={() => dialog.current?.close()}>Close</button>{onEdit && <button type="button" className="pro-button" onClick={() => { dialog.current?.close(); onEdit(); }}>Edit requirement</button>}</div>
    </dialog>
  </>;
}
