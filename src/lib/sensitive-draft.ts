import type { DraftChecklistItem } from "./draftChecklist";

const marker = "[private detail]";

/** Mask recognizable personal identifiers and secret values before hosted extraction. */
export function redactDraftText(text: string): string {
  return text
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/gi, marker)
    .replace(/\b(?:AIza[\w-]{20,}|sk-(?:proj-)?[\w-]{16,}|gh[pousr]_[\w-]{20,})\b/g, marker)
    .replace(/\b((?:api[_ -]?key|access[_ -]?token|password|passwd|secret|otp|pin)\s*[:=]\s*)(?:\[private detail\]|"[^"\r\n]+"|'[^'\r\n]+'|[^\s,;]+)/gi, "$1" + marker)
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, marker)
    .replace(/(?<!\w)\+?\d(?:[ .()-]*\d){9,18}(?!\w)/g, marker);
}

export function partitionSensitiveDraft(items: readonly DraftChecklistItem[]) {
  const ordinary: DraftChecklistItem[] = [];
  const review: DraftChecklistItem[] = [];
  for (const item of items) {
    const text = redactDraftText(item.text);
    if (/\[private detail\]|specified private detail/i.test(text)) {
      review.push({ ...item, text: text.replace(/\[private detail\]/gi, "specified private detail") });
    } else {
      ordinary.push(item);
    }
  }
  return { ordinary, review };
}
