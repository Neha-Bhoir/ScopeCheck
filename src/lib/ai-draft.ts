import { trimChecklistText, type DraftChecklistItem, type DraftChecklistFlag } from "./draftChecklist";
import { isScopePriority, scopePriorities } from "./scope";

export const AI_INPUT_LIMIT = 6_000;
export const AI_ITEM_LIMIT = 24;
export const AI_ITEM_TEXT_LIMIT = 300;

export function readDraftSuggestions(value: unknown): DraftChecklistItem[] | null {
  if (typeof value !== "object" || value === null || !("items" in value)
    || Object.keys(value).length !== 1 || !Array.isArray(value.items) || value.items.length > AI_ITEM_LIMIT) return null;

  const unique = new Map<string, DraftChecklistItem>();
  for (const item of value.items) {
    if (!item || typeof item !== "object" || Object.keys(item).length !== 3 || typeof item.text !== "string" || item.text.length > AI_ITEM_TEXT_LIMIT
      || !isScopePriority(item.priority)
      || !Array.isArray(item.flags) || item.flags.length > 2
      || !item.flags.every((flag: unknown) => flag === "vague" || flag === "conflict")) return null;

    const text = trimChecklistText(item.text).replace(/\s+/g, " ");
    const key = text.normalize("NFKC").toLowerCase().replace(/[.!?।]+$/, "").trimEnd();
    if (!/[\p{L}\p{N}]/u.test(key)) return null;
    const existing = unique.get(key);
    const flags = [...new Set<DraftChecklistFlag>([...(existing?.flags ?? []), ...item.flags])];
    unique.set(key, {
      text: existing?.text ?? text,
      priority: existing && scopePriorities.indexOf(existing.priority) < scopePriorities.indexOf(item.priority)
        ? existing.priority : item.priority,
      flags,
    });
  }
  return [...unique.values()];
}
