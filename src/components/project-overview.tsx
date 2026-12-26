import { useEffect, useEffectEvent, useId, useRef, useState, type ReactNode } from "react";
import { freeAiLimit } from "../lib/access";
import { UpgradeButton } from "./account-controls";
import { ProLock } from "./pro-lock";
import { applyProjectAction, isPreset } from "../lib/projects";
import { Trash2 } from "lucide-react";
import { trimChecklistText, type DraftChecklistFlag, type DraftChecklistItem } from "../lib/draftChecklist";
import { exportJson, exportMarkdown } from "../lib/export";
import type { Project, ProjectAction, ProjectDraftItem } from "../lib/projects";
import { filterScope, getReadiness, getScopeCounts, priorityLabels, type LockedScope, type ScopeCounts, type ScopeFilter, type ScopeItem } from "../lib/scope";
import { EmptyState } from "./empty-state";
import { WorkspaceDialog, type WorkspaceDialogState } from "./workspace-dialog";
import { AI_ITEM_LIMIT, readDraftSuggestions } from "../lib/ai-draft";
import { redactDraftText } from "../lib/sensitive-draft";
import { SensitiveReviewDialog } from "./sensitive-review-dialog";
import { BriefUpload } from "./brief-upload";
import { ProjectTimeline, ProjectVitals, SignOffReport } from "./project-insights";
import { exportScopeCsv, projectTracking, projectVitals } from "../lib/pro";
import { BeforeAfterDiff, ClarifyButton, DeliveryDateSetting, ImpactSummary, ScopeSettings } from "./scope-details";

const statuses = ["done", "open", "dropped"] as const;
const statusLabels = { done: "Done", open: "Open", dropped: "Dropped" };
const statusColors = { done: "bg-soft text-accent", open: "bg-canvas text-muted", dropped: "bg-amber-50 text-amber-900" };
const primaryButton = "pro-button";
const secondaryButton = "pro-button secondary";
const rowButton = "pro-control min-h-8 rounded-md px-2 font-semibold";
const filters: readonly { id: ScopeFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "original", label: "Original Scope" },
  { id: "added", label: "Added Work" },
  { id: "open", label: "Open" },
  { id: "open-priority", label: "Open Urgent or High" },
  { id: "missed", label: "Missed" },
  { id: "dropped", label: "Dropped" },
];

type DisplayItem = Omit<ScopeItem, "status"> & {
  readonly status?: ScopeItem["status"];
  readonly flags?: readonly DraftChecklistFlag[];
  readonly additionReason?: string;
  readonly addedAt?: string;
};

function CountCard({ title, counts, wrapped }: { title: string; counts: ScopeCounts; wrapped: boolean }) {
  return (
    <section aria-label={`${title} counts`} className="min-w-0 rounded-2xl border border-line bg-white p-4 sm:p-5">
      <h3 className="text-sm font-semibold sm:text-base">{title}</h3>
      <dl className="mt-4 grid grid-cols-3 gap-1.5 sm:gap-3">
        {statuses.map((status) => (
          <div className="flex flex-col-reverse gap-0.5" key={status}>
            <dt className="text-xs text-muted">{wrapped && status === "open" ? "Missed" : statusLabels[status]}</dt>
            <dd className="text-xl font-semibold tabular-nums sm:text-2xl">{counts[status]}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Checklist({ title, items, empty, wrapped, headerAction, rowActions, hours }: {
  title: string;
  items: readonly DisplayItem[];
  empty: string;
  wrapped?: boolean;
  headerAction?: ReactNode;
  rowActions?: (item: DisplayItem) => ReactNode;
  hours?: Readonly<Record<string, number>>;
}) {
  return (
    <section aria-label={title} className="overflow-hidden rounded-2xl border border-line bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5">
        <h3 className="text-base font-semibold">{title}</h3>
        {headerAction}
      </div>
      {items.length ? (
        <ul className="divide-y divide-line border-t border-line">
          {items.map((item) => {
            const status = item.status ?? "open";
            return (
              <li key={item.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2.5 px-4 py-3.5 sm:px-5">
                <div className="min-w-0 flex-[1_1_14rem]">
                  <p className="text-sm leading-relaxed font-medium [overflow-wrap:anywhere]">{item.text}</p>
                  {item.dropReason && <p className="mt-1 text-xs leading-relaxed text-muted [overflow-wrap:anywhere]">{item.dropReason}</p>}
                  {item.additionReason && <p className="mt-1 text-xs leading-relaxed text-muted [overflow-wrap:anywhere]">{item.additionReason}</p>}
                  {item.addedAt && <p className="mt-1 text-xs text-muted">Added <time dateTime={item.addedAt}>{new Date(item.addedAt).toLocaleDateString()}</time></p>}
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                  {item.flags?.map((flag) => (
                    <span key={flag} className="rounded-full bg-amber-50 px-2 py-1 font-medium text-amber-900">
                      {flag === "vague" ? "Needs detail" : "Conflict"}
                    </span>
                  ))}
                  <span className="px-1 text-muted">{priorityLabels[item.priority]}</span>
                  {hours?.[item.id] !== undefined && <span className="font-mono text-muted">{hours[item.id]} hrs</span>}
                  {item.status && <span className={`rounded-full px-2 py-1 font-semibold ${statusColors[status]}`}>{wrapped && status === "open" ? "Missed" : statusLabels[status]}</span>}
                  {rowActions?.(item)}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="border-t border-line px-4 py-4 text-sm text-muted sm:px-5">{empty}</p>
      )}
    </section>
  );
}

function LockedChecklists({ pro, scope, wrapped, rowActions, onAdd, hours }: {
  pro: boolean;
  scope: LockedScope;
  wrapped: boolean;
  rowActions: (item: DisplayItem) => ReactNode;
  onAdd: () => void;
  hours?: Readonly<Record<string, number>>;
}) {
  const [selectedFilter, setFilter] = useState<ScopeFilter>("all");
  const activeFilters = wrapped ? filters.filter(({ id }) => id !== "open" && id !== "open-priority") : filters;
  const filter = activeFilters.some(({ id }) => id === selectedFilter) ? selectedFilter : "all";
  const { original, added } = filterScope(scope, filter, wrapped);
  const showOriginal = filter === "all" || filter === "original" || original.length > 0;
  const showAdded = filter === "all" || filter === "added" || added.length > 0;

  return (
    <>
      <div role="group" aria-label="Filter checklist" className="flex flex-wrap gap-1 self-start rounded-xl border border-line bg-white p-1">
        {activeFilters.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)} className="pro-control min-h-9 rounded-lg px-3 text-sm font-semibold">
            {label}
          </button>
        ))}
      </div>
      {!showOriginal && !showAdded && (
        <EmptyState title={filter === "missed" ? "No missed items" : filter === "dropped" ? "No dropped items" : filter === "open-priority" ? "No open Urgent or High items" : "No open items"}
          description={filter === "missed" && !wrapped ? "Open items count as missed after wrap-up." : undefined} />
      )}
      {showOriginal && <Checklist title="Original checklist" items={original} empty="No checklist items yet." wrapped={wrapped} rowActions={rowActions} hours={hours} />}
      {showAdded && <Checklist title="Added work" items={added} empty="No work added yet." wrapped={wrapped} rowActions={pro ? rowActions : undefined} hours={hours}
        headerAction={!wrapped && (filter === "all" || filter === "added") && (
          pro ? <button type="button" className={secondaryButton} onClick={onAdd}>Add work</button> : <ProLock label="Add work" />
        )} />}
    </>
  );
}

function WrapUpExports({ project, pro }: { project: Project; pro: boolean }) {
  const [copyMessage, setCopyMessage] = useState("");
  const [manualCopy, setManualCopy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const optionsId = useId();

  function closeMenu() {
    setMenuOpen(false);
    button.current?.focus();
  }

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(exportMarkdown(project));
      setManualCopy(false);
      setCopyMessage("Markdown summary copied.");
    } catch {
      setManualCopy(true);
      setCopyMessage("Clipboard access is unavailable. Select and copy the summary below.");
    }
  }

  function download(format: "json" | "csv") {
    if (format === "csv" && !pro) return;
    const url = URL.createObjectURL(new Blob([format === "json" ? exportJson(project) : "\uFEFF" + exportScopeCsv(project)], { type: format === "json" ? "application/json" : "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `scopecheck-${project.id}.${format}`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section aria-label="Wrap-up exports" className="mb-5 rounded-2xl border border-line bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-semibold">Wrap-up exports</h3>
        <div className="relative" onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setMenuOpen(false);
        }} onKeyDown={(event) => {
          if (event.key === "Escape" && menuOpen) closeMenu();
        }}>
          <button ref={button} type="button" aria-expanded={menuOpen} aria-controls={optionsId} onClick={() => setMenuOpen(!menuOpen)} className={`${secondaryButton} gap-2`}>
            Export <span aria-hidden="true" className="text-xs">▾</span>
          </button>
          <div id={optionsId} hidden={!menuOpen} className="absolute right-0 z-10 mt-2 w-46 rounded-xl border border-line bg-white p-1.5 shadow-lg">
            <button type="button" onClick={() => { closeMenu(); void copySummary(); }} className="pro-control block min-h-10 w-full rounded-md px-2.5 text-left text-sm font-medium">Copy Markdown summary</button>
            <button type="button" onClick={() => { closeMenu(); download("json"); }} className="pro-control block min-h-10 w-full rounded-md px-2.5 text-left text-sm font-medium">Download JSON</button>
            {pro && <button type="button" onClick={() => { closeMenu(); download("csv"); }} className="pro-control block min-h-10 w-full rounded-md px-2.5 text-left text-sm font-medium">Download CSV</button>}
          </div>
        </div>
        {!pro && <><ProLock label="Download CSV" /><ProLock label="Print client sign-off" /></>}
        {pro && <button type="button" className={secondaryButton} onClick={() => window.print()}>Print client sign-off</button>}
      </div>
      {copyMessage && <p role="status" className="mt-3 text-sm text-muted">{copyMessage}</p>}
      {manualCopy && <textarea aria-label="Markdown summary" rows={6} readOnly value={exportMarkdown(project)} onFocus={(event) => event.currentTarget.select()} className="mt-3 w-full rounded-lg border border-line p-3 text-sm" />}
    </section>
  );
}

async function readRemainingAi(signal?: AbortSignal): Promise<number> {
  const response = await fetch("/api/ai/parse", { signal, cache: "no-store" });
  if (!response.ok) throw Error("AI usage is temporarily unavailable.");
  const { remaining } = await response.json();
  if (!Number.isInteger(remaining) || remaining < 0 || remaining > freeAiLimit) {
    throw Error("Could not read remaining AI uses.");
  }
  return remaining;
}

export function ProjectOverview({ demo = false, project, aiEnabled = false, pro = false, initialAi = false, localDemo = false, onAction, onDelete, onEditPreset }: {
  project: Project;
  aiEnabled?: boolean;
  pro?: boolean;
  initialAi?: boolean;
  localDemo?: boolean;
  onAction: (action: ProjectAction) => string | undefined;
  demo?: boolean;
  onDelete: () => string | undefined;
  onEditPreset?: () => void;
}) {
  const { scope } = project;
  const locked = scope.phase === "locked";
  const wrapped = Boolean(project.wrappedAt);
  const readiness = getReadiness(scope);
  const counts = getScopeCounts(scope);
  const [dialog, setDialog] = useState<WorkspaceDialogState>();
  const [remaining, setRemaining] = useState<number>();
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [aiError, setAiError] = useState("");
  const [privateReview, setPrivateReview] = useState<{
    notes: string;
    expectedItems: readonly ProjectDraftItem[];
    ordinary: DraftChecklistItem[];
    review: DraftChecklistItem[];
  }>();
  const request = useRef<AbortController | null>(null);
  const hours = pro ? projectTracking(project).hours : undefined;
  const [error, setError] = useState("");
  const [selectedDraftPanel, setDraftPanel] = useState<"notes" | "checklist">();
  const [projectTab, setProjectTab] = useState<"checklist" | "diff">("checklist");
  const draftPanel = selectedDraftPanel ?? (!locked && scope.items.length ? "checklist" : "notes");
  const done = counts.original.done + counts.added.done;
  const active = done + counts.original.open + counts.added.open;
  const prioritized = locked && !wrapped ? filterScope(scope, "open-priority", false) : undefined;
  const openPriorityCount = prioritized ? prioritized.original.length + prioritized.added.length : 0;

  useEffect(() => {
    if (!aiEnabled || pro || locked || generating) return;
    const controller = new AbortController();
    void readRemainingAi(controller.signal).then((uses) => {
      if (!controller.signal.aborted) setRemaining(uses);
    }).catch(() => {});
    return () => controller.abort();
  }, [aiEnabled, pro, locked, generating]);

  function run(action: ProjectAction) {
    const failure = onAction(action);
    if (!failure && (action.type === "generate-draft" || action.type === "apply-ai-draft" || action.type === "add-draft-item")) {
      setError("");
      setDraftPanel("checklist");
    }
    return failure;
  }

  function apply(action: ProjectAction) {
    setError(run(action) ?? "");
  }

  function openDialog(state: WorkspaceDialogState) {
    setError("");
    setDialog(state);
  }

  async function generateAi() {
    if (request.current || !aiEnabled || scope.phase !== "draft") return;
    if (!pro && remaining === 0) return setShowUpgrade(true);
    if (!trimChecklistText(project.notes)) return;
    if (project.notes.length > 8000) return setAiError("Use at most 8,000 characters for AI generation.");
    const controller = new AbortController();
    request.current = controller;
    setGenerating(true);
    setAiError("");
    setError("");
    try {
      const response = await fetch("/api/ai/parse", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: redactDraftText(project.notes) }), signal: controller.signal,
      });
      const body = await response.json();
      if (controller.signal.aborted) return;
      if (body?.code === "AI_TRIAL_EXHAUSTED") {
        setRemaining(0);
        setShowUpgrade(true);
        return;
      }
      if (!response.ok || body?.source !== "ai") {
        setAiError(response.status === 429 ? "AI is busy. Try again later." : "AI is unavailable right now.");
        return;
      }
      const items = readDraftSuggestions({ items: body.items });
      const review = body.reviewItems === undefined ? [] : readDraftSuggestions({ items: body.reviewItems });
      if (!items || !review || items.length + review.length > AI_ITEM_LIMIT) {
        setAiError("AI returned an invalid checklist. Try again.");
        return;
      }
      if (!items.length && !review.length) {
        setAiError("No usable requirements found. Try adding more detail.");
        return;
      }
      let expectedItems = scope.items;
      if (items.length) {
        const action = { type: "apply-ai-draft", notes: project.notes, expectedItems, items } as const;
        const failure = run(action);
        if (failure) {
          setError(failure);
          return;
        }
        const next = applyProjectAction(project, action);
        if (next.scope.phase === "draft") expectedItems = next.scope.items;
      }
      if (review.length) setPrivateReview({ notes: project.notes, expectedItems, ordinary: items, review });
    } catch {
      if (!controller.signal.aborted) setAiError("AI is unavailable right now.");
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setGenerating(false);
    }
  }

  const startExtraction = useEffectEvent(generateAi);
  useEffect(() => {
    return () => request.current?.abort();
  }, []);

  useEffect(() => {
    if (!initialAi || !pro || !aiEnabled || locked) return;
    const timer = window.setTimeout(() => {
      window.history.replaceState(window.history.state, "", window.location.pathname);
      // A shared project URL alone must never submit notes.
      try {
        if (sessionStorage.getItem("scopecheck:extract") !== project.id) return;
        sessionStorage.removeItem("scopecheck:extract");
      } catch { return; }
      void startExtraction();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initialAi, pro, aiEnabled, locked, project.id]);

  function generateLocally() {
    if (scope.phase === "draft" && scope.items.length && trimChecklistText(project.notes)) openDialog({ type: "generate-draft" });
    else apply({ type: "generate-draft" });
  }

  function draftActions(item: DisplayItem) {
    return <>
      {pro && item.flags?.includes("vague") && <ClarifyButton text={item.text} onEdit={() => openDialog({ type: "edit-draft-item", item })} />}
      <button type="button" className={rowButton} aria-label={`Edit ${item.text}`} onClick={() => openDialog({ type: "edit-draft-item", item })}>Edit</button>
      <button type="button" className={rowButton} aria-label={`Remove ${item.text}`} onClick={() => apply({ type: "remove-draft-item", id: item.id })}>Remove</button>
    </>;
  }

  function trackingActions(item: DisplayItem) {
    const wording = pro && item.flags?.includes("vague") ? <ClarifyButton text={item.text} /> : null;
    if (wrapped || item.status === "dropped") return wording;
    const label = item.status === "done" ? "Mark open" : "Mark done";
    return <>
      {wording}
      <button type="button" className={rowButton} aria-label={`${label} ${item.text}`} onClick={() => apply({ type: "set-status", id: item.id, status: item.status === "done" ? "open" : "done" })}>{label}</button>
      <button type="button" className={rowButton} aria-label={`Drop ${item.text}`} onClick={() => openDialog({ type: "drop-item", item })}>Drop</button>
    </>;
  }

  return (
    <article aria-labelledby="project-title">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3 sm:mb-7">
        <div className="min-w-0 flex-[1_1_20rem]">
          <p className="mb-2.5 inline-flex items-center gap-2 rounded-full bg-soft px-3 py-1 text-xs font-semibold text-accent">
            <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" /> {locked ? projectVitals(project).stage : "Draft checklist"}
          </p>
          <h2 id="project-title" className="max-w-4xl text-[1.8rem] leading-tight font-semibold tracking-[-0.035em] [overflow-wrap:anywhere] sm:text-[2.65rem]">{project.title}</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <DeliveryDateSetting project={project} onAction={run} />
          {isPreset(project) && <button type="button" className="pro-button secondary" onClick={onEditPreset} disabled={!pro} title="Open an editable draft copy">Edit this project</button>}
          {!wrapped && <>
            {pro ? <ScopeSettings project={project} onAction={run} /> : <ProLock label="Hourly rate" />}
            {locked ? (
              <button type="button" className={primaryButton} onClick={() => openDialog({ type: "wrap-up" })}>Wrap up</button>
            ) : (
              <button type="button" className={primaryButton} disabled={!scope.items.length} onClick={() => openDialog({ type: "lock" })}>Lock baseline</button>
            )}
          </>}
        </div>
      </header>

      {pro && <ProjectVitals project={project} />}
      <div className={`mb-7 grid-cols-2 gap-2.5 sm:gap-3 lg:gap-4 ${pro ? "" : "min-[53rem]:grid-cols-[1.2fr_1fr_1fr]"} ${locked ? "grid" : "hidden min-[56rem]:grid"}`}>
        {!pro && <section aria-label="Overall readiness" className="col-span-2 min-w-0 rounded-2xl border border-[#cbded0] bg-soft p-4 min-[53rem]:col-span-1 sm:p-5">
          <h3 className="text-sm font-semibold text-accent sm:text-base">Overall readiness</h3>
          <p className={readiness.percentage === null ? "mt-3 text-lg font-semibold text-accent" : "mt-2 text-4xl leading-none font-semibold tracking-tight text-accent tabular-nums"}>
            {readiness.label}
          </p>
          {readiness.percentage !== null && (
            <progress aria-label="Overall readiness" value={readiness.percentage} max={100} className="mt-3 block h-1.5 w-full appearance-none overflow-hidden rounded-full bg-[#d2e2d5] [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-accent [&::-webkit-progress-bar]:bg-[#d2e2d5] [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-accent" />
          )}
          {locked && active > 0 && <p className="mt-3 text-xs text-accent">{done} of {active} active items done{!wrapped && <> · {openPriorityCount} Urgent or High open</>}</p>}
        </section>}
        <CountCard title="Original scope" counts={counts.original} wrapped={wrapped} />
        <CountCard title="Added work" counts={counts.added} wrapped={wrapped} />
      </div>

      {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      {wrapped && <WrapUpExports project={project} pro={pro} />}
      {pro && locked && <ImpactSummary project={project} />}
      <div className="pro-actions mb-4 w-full" role="group" aria-label="Project views">
        <button type="button" className="pro-button secondary" aria-pressed={projectTab === "checklist"} onClick={() => setProjectTab("checklist")}>Checklist</button>
        {pro ? <button type="button" className="pro-button secondary" aria-pressed={projectTab === "diff"} onClick={() => setProjectTab("diff")}>Before vs After Diff</button> : <ProLock label="Before vs After Diff" />}
        {!isPreset(project) && <button type="button" className="pro-button pro-delete-button" aria-label="Delete project" title="Delete project" onClick={() => demo ? setError(onDelete() ?? "") : openDialog({ type: "delete-project" })}><Trash2 size={17} aria-hidden="true" /></button>}
      </div>
      {pro && projectTab === "diff" ? <BeforeAfterDiff project={project} /> : locked ? (
        <div className="space-y-4">
          <LockedChecklists pro={pro} scope={scope} wrapped={wrapped} rowActions={trackingActions} hours={hours} onAdd={() => openDialog({ type: "add-work" })} />
          {project.notes.trim() && (
            <details className="rounded-2xl border border-line bg-white px-4 py-4 sm:px-5">
              <summary className="pro-control cursor-pointer text-sm font-semibold">Original notes</summary>
              <p className="mt-3 text-sm leading-relaxed whitespace-pre-wrap text-muted [overflow-wrap:anywhere]">{project.notes}</p>
            </details>
          )}
        </div>
      ) : (
        <div className="grid items-start gap-4 min-[56rem]:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div role="group" aria-label="Draft view" className="flex gap-2 min-[56rem]:hidden">
            <button type="button" aria-controls="draft-notes-panel" aria-pressed={draftPanel === "notes"} onClick={() => setDraftPanel("notes")} className={secondaryButton}>Notes</button>
            <button type="button" aria-controls="draft-checklist-panel" aria-pressed={draftPanel === "checklist"} onClick={() => setDraftPanel("checklist")} className={secondaryButton}>Checklist</button>
          </div>
          <div id="draft-notes-panel" className={`min-w-0 rounded-2xl border border-line bg-white p-4 sm:p-5 ${draftPanel === "notes" ? "" : "hidden min-[56rem]:block"}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="project-notes" className="text-base font-semibold">Original notes</label>
              <button type="button" className={secondaryButton} onClick={() => openDialog({ type: "manual-checklist" })}>Manual checklist</button>
            </div>
            <textarea id="project-notes" rows={9} placeholder="Paste requirements from chat or email" value={project.notes} onChange={(event) => apply({ type: "save-notes", notes: event.target.value })} className="mt-3 block w-full rounded-lg border border-line bg-canvas px-3 py-2.5 text-sm leading-relaxed" />
            {!pro && <div className="pro-actions mt-3"><ProLock label="Upload brief" /></div>}
            {pro && <BriefUpload allowPdf={!localDemo} onText={(text) => apply({ type: "save-notes", notes: project.notes ? project.notes + "\n\n" + text : text })} />}
            {!aiEnabled && !localDemo && <button type="button" className="pro-button secondary mt-3" disabled={!project.notes.trim()} onClick={generateLocally}>Generate locally</button>}
            {aiEnabled && <div className="mt-3 space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <button type="button" className="pro-button pro-generate" disabled={generating || (!trimChecklistText(project.notes) && remaining !== 0)} onClick={generateAi}>
                  {generating ? "Generating…" : "Generate with AI"}
                </button>
                {!pro && <span role="status" className="pro-ai-usage">{remaining ?? "–"}/{freeAiLimit} AI uses left</span>}
              </div>
              {remaining !== 0 && scope.items.length > 0 && <p className="text-xs text-muted">Generating replaces this draft.</p>}
              {aiError && !generating && remaining !== 0 && <p role="alert" className="text-sm text-muted">{aiError} <button type="button" className="pro-control rounded underline" onClick={() => { setAiError(""); generateLocally(); }}>Generate locally</button></p>}
              {!pro && remaining === 0 && <div className="pro-ai-limit">
                <p>You’ve used all {freeAiLimit} free AI generations. Upgrade to continue with AI or add checklist items manually.</p>
                <div className="pro-actions">
                  <button type="button" className="pro-button secondary" onClick={() => setShowUpgrade(true)}>Upgrade to Pro</button>
                  <button type="button" className="pro-button secondary" onClick={() => openDialog({ type: "manual-checklist" })}>Manual checklist</button>
                </div>
              </div>}
            </div>}
          </div>
          <div id="draft-checklist-panel" className={draftPanel === "checklist" ? "" : "hidden min-[56rem]:block"}>
            <Checklist title="Draft checklist" items={scope.items} empty="Generate a checklist from your notes or add an item manually." rowActions={draftActions} hours={hours}
              headerAction={<button type="button" className={secondaryButton} onClick={() => openDialog({ type: "add-draft-item" })}>Add item</button>} />
          </div>
        </div>
      )}
      <ProjectTimeline project={project} pro={pro} />
      {pro && <SignOffReport project={project} />}
      {dialog && <WorkspaceDialog state={dialog} project={project} pro={pro} onAction={run} onDelete={onDelete} onClose={() => setDialog(undefined)} />}
      {!locked && privateReview && <SensitiveReviewDialog items={privateReview.review}
        onClose={() => setPrivateReview(undefined)}
        onApply={(approved) => approved.length ? run({ type: "apply-ai-draft", notes: privateReview.notes, expectedItems: privateReview.expectedItems, items: [...privateReview.ordinary, ...approved] }) : undefined} />}
      {showUpgrade && <UpgradeButton initiallyOpen exhausted onDismiss={() => setShowUpgrade(false)} />}
    </article>
  );
}
