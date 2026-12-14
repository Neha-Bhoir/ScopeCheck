import { useEffect, useRef, useState, type FormEvent } from "react";
import { freeAiLimit } from "../lib/access";
import { readDraftSuggestions } from "../lib/ai-draft";
import { trimChecklistText, type DraftChecklistItem } from "../lib/draftChecklist";
import type { ProjectAction, ProjectDraftItem } from "../lib/projects";
import { priorityLabels } from "../lib/scope";

const primary = "min-h-10 rounded-lg bg-accent px-3 text-sm font-semibold text-white hover:bg-ink disabled:opacity-45";
const secondary = "min-h-10 rounded-lg border border-line px-3 text-sm font-semibold text-accent hover:bg-soft";

export function AiDraftDialog({ notes, existingItems, onAction, onClose, onLocal, onExhausted, onGenerated, remaining }: {
  notes: string;
  existingItems: readonly ProjectDraftItem[];
  onAction: (action: ProjectAction) => string | undefined;
  onClose: () => void;
  onLocal: () => void;
  remaining?: number;
  onExhausted: () => void;
  onGenerated: (signal: AbortSignal) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const inFlight = useRef<AbortController | null>(null);
  const [source] = useState(() => ({ notes, items: existingItems }));
  const [preview, setPreview] = useState(notes);
  const [suggestions, setSuggestions] = useState<DraftChecklistItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const limit = 8_000;

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    return () => inFlight.current?.abort();
  }, []);

  function close() {
    inFlight.current?.abort();
    dialog.current?.close();
    onClose();
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || !trimChecklistText(preview) || preview.length > limit) return;

    const controller = new AbortController();
    inFlight.current = controller;
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/ai/parse", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: preview }), signal: controller.signal,
      });
      const body = await response.json().catch(() => null);
      if (controller.signal.aborted) return;
      if (body?.code === "AI_TRIAL_EXHAUSTED") {
        close();
        onExhausted();
        return;
      }
      if (!response.ok && !(response.status === 429 && body?.source === "local")) {
        const fallback = response.status === 429
          ? "AI drafting is rate-limited. Try again later or use the local checklist."
          : "AI drafting is unavailable. Try again or use the local checklist.";
        if (!controller.signal.aborted) setError(typeof body?.error === "string" ? body.error : fallback);
        return;
      }
      const items = readDraftSuggestions({ items: body?.items });
      setNotice(typeof body?.notice === "string" ? body.notice : "");
      if (items?.length) {
        setSuggestions(items);
        if (body.source === "ai") onGenerated(controller.signal);
      }
      else setError(items
        ? "No actionable requirements were found. Revise the preview or use the local checklist."
        : "The response was unusable. Try again or use the local checklist.");
    } catch {
      if (!controller.signal.aborted) setError("AI drafting is unavailable. Try again or use the local checklist.");
    } finally {
      inFlight.current = null;
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  function apply() {
    if (!suggestions) return;
    const failure = onAction({ type: "apply-ai-draft", notes: source.notes, expectedItems: source.items, items: suggestions });
    if (failure) setError(failure);
    else close();
  }

  return (
    <dialog ref={dialog} aria-labelledby="ai-draft-heading" onCancel={(event) => { event.preventDefault(); close(); }} className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl border border-line bg-white p-5 text-ink shadow-xl backdrop:bg-ink/35 sm:p-7">
      <h2 id="ai-draft-heading" className="text-2xl font-semibold tracking-tight">{suggestions ? "Review draft suggestions" : "Review text for Gemini"}</h2>
      {notice && <p className="mt-2 text-sm text-muted" role="status">{notice}</p>}
      {suggestions ? (
        <>
          {remaining === 0 && <p className="mt-2 text-sm text-muted" role="status">This was your last free AI generation. You can still apply these suggestions.</p>}
          <ol className="my-4 list-decimal space-y-3 pl-5 text-sm">
            {suggestions.map((item) => (
              <li key={item.text} className="[overflow-wrap:anywhere]">
                <p className="font-semibold">{item.text}</p>
                <p className="text-muted">{priorityLabels[item.priority]}{item.flags.map((flag) => flag === "vague" ? " · Needs detail" : " · Conflict")}</p>
              </li>
            ))}
          </ol>
          {source.items.length > 0 && <p className="mb-4 text-sm text-muted">Applying these suggestions replaces the existing draft and its edits.</p>}
          {error && <p role="alert" className="mb-4 text-sm text-red-800">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className={secondary} onClick={close}>Cancel</button>
            <button type="button" className={secondary} onClick={() => { setSuggestions(null); setError(""); }}>Edit review text</button>
            <button type="button" className={primary} onClick={apply}>{source.items.length ? "Replace draft" : "Apply suggestions"}</button>
          </div>
        </>
      ) : (
        <form onSubmit={send} className="mt-4 space-y-4">
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">When enabled, Google receives the text below. Use only non-sensitive, non-confidential text. Remove client identifiers and credentials. Edits here are separate from Original notes.</p>
          {remaining !== undefined && <p className="text-sm text-muted">{remaining} of {freeAiLimit} included AI generations left</p>}
          <label className="block text-sm font-semibold">
            Text to send
            <textarea value={preview} readOnly={loading} onChange={(event) => { setPreview(event.target.value); setError(""); }} rows={8} className="mt-2 w-full rounded-lg border border-line bg-canvas p-3 font-normal" />
          </label>
          <p className={`text-xs ${preview.length > limit ? "text-red-800" : "text-muted"}`}>{preview.length.toLocaleString()} / {limit.toLocaleString()} characters</p>
          {loading && <p role="status" className="text-sm text-muted">Preparing suggestions…</p>}
          {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className={secondary} onClick={close}>Cancel</button>
            {!loading && error && <button type="button" className={secondary} onClick={() => { close(); onLocal(); }}>Generate checklist locally</button>}
            <button type="submit" className={primary} disabled={loading || !trimChecklistText(preview) || preview.length > limit}>Generate with AI</button>
          </div>
        </form>
      )}
    </dialog>
  );
}
