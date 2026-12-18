import { Check, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { DraftChecklistItem } from "../lib/draftChecklist";
import { priorityLabels } from "../lib/scope";

export function SensitiveReviewDialog({ items, onApply, onClose }: {
  items: readonly DraftChecklistItem[];
  onApply: (approved: readonly DraftChecklistItem[]) => string | undefined;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [approved, setApproved] = useState<number[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return <dialog ref={ref} className="pro-dialog" aria-labelledby="sensitive-review-title" onCancel={(event) => {
    event.preventDefault();
    onClose();
  }}>
    <h2 id="sensitive-review-title">Review private requirements</h2>
    <p className="pro-muted">Approve the requirements you want to keep. Private values are masked.</p>
    <ul className="my-4 space-y-2">
      {items.map((item, index) => {
        const selected = approved.includes(index);
        return <li key={index} className="rounded-lg border border-line p-3">
          <p className="break-words">{item.text}</p>
          <p className="pro-muted">{priorityLabels[item.priority]}</p>
          <div role="group" aria-label={item.text} className="pro-actions mt-2">
            <button type="button" className="pro-button secondary" aria-pressed={selected}
              onClick={() => setApproved((current) => [...current.filter((id) => id !== index), index])}>
              <Check size={16} aria-hidden="true" /> Approve
            </button>
            <button type="button" className="pro-button secondary" aria-pressed={!selected}
              onClick={() => setApproved((current) => current.filter((id) => id !== index))}>
              <X size={16} aria-hidden="true" /> Remove
            </button>
          </div>
        </li>;
      })}
    </ul>
    {error && <p role="alert" className="pro-error">{error}</p>}
    <div className="pro-actions justify-end">
      <button type="button" className="pro-button secondary" onClick={onClose}>Skip all</button>
      <button type="button" className="pro-button" onClick={() => {
        const failure = onApply(items.filter((_, index) => approved.includes(index)));
        if (failure) setError(failure);
        else onClose();
      }}>Apply review</button>
    </div>
  </dialog>;
}
