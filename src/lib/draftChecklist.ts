import type { ScopePriority } from "./scope";

export type DraftChecklistFlag = "vague" | "conflict";

export type DraftChecklistItem = {
  text: string;
  priority: ScopePriority;
  flags: DraftChecklistFlag[];
};

const listMarker = /^(?:[•‣▪◦]\s*|(?:[-*+–—]|\d+[.)]|\(\d+\))(?:\s+|$))/u;
const taskMarker = /^\[[ x]\](?:\s+|$)/i;
const paddingCharacter = /[\s\u200B\u2060]/;
const invisibleSpacing = /[\u200B\u2060\uFEFF]/g;
const vagueWording = /^(?:maybe|perhaps)\b|\b(?:tbd|to be (?:decided|determined|confirmed)|as needed|if possible|or similar|fast|modern|attractive|user[- ]friendly|clean)\b|(?:\?|\betc\.?)$/i;
const greeting = /^(?:[Hh]i|[Hh]ello|[Hh]ey)(?:\s+\p{Lu}[\p{L}’'-]*){0,2}\s*[,!:]\s*/u;
const filler = /^(?:hi|hello|hey|please|(?:we|i)\s+(?:need|want|would like)(?:\s+to)?|also add|can you|could you|would you)\b[\s,:-]*/i;
const chatHeader = /^(?:\[\d[\d /.:,\-]*(?:\s?[ap]m)?\]|\d[\d /.:,\-]*(?:\s?[ap]m)?\s+-)\s+[^:\r\n]{1,60}:\s*/i;
const requestList = /\b(?:we|i)\s+(?:need|want|would like)\b/i;
const groupedDetail = /\b(?:with|using|including|between|such as|for|where|when|so that|if)\b/i;
const actionStart = /^(?:add|build|create|design|enable|export|fix|include|publish|remove|send|set up|show|support|update)\s+\S/i;
const abbreviation = /\b(?:mr|mrs|ms|dr|prof|vs|e\.g|i\.e|a\.m|p\.m)\.$/i;
const attachedClause = /^(?:(?:and\s+)?(?:if|when|where|because|with|using|including|which|so that)\b|optional[.!?]*$|later[.!?]*$)/i;
const descriptionWord = /\b(?:fast|modern|attractive|user[- ]friendly|clean)$/i;
const oppositeActions = new Map([
  ["disable", "enable"],
  ["exclude", "include"],
  ["forbid", "allow"],
  ["hide", "show"],
  ["remove", "add"],
]);
const affirmativeActions = new Set(oppositeActions.values());

function conflictSignature(text: string): { key: string; negated: boolean } {
  const statement = text.replace(/[.!]+$/, "").trimEnd();
  const negation = /^(?:do not|don['’]t) (?!only\b)/;
  const negated = negation.test(statement);
  const action = statement.replace(negation, "");
  const [verb] = action.split(" ", 1);
  const opposite = oppositeActions.get(verb);

  if (opposite && action.length > verb.length) {
    return { key: opposite + action.slice(verb.length), negated: !negated };
  }
  if (negated || affirmativeActions.has(verb)) {
    return { key: action, negated };
  }

  const obligation = /^(.+?) (must|should|shall) (?:(not)(?! only\b) )?(.+)$/.exec(statement);
  if (obligation) {
    const [, subject, modal, prohibition, requiredAction] = obligation;
    return { key: `${subject} ${modal} ${requiredAction}`, negated: Boolean(prohibition) };
  }
  return { key: statement, negated: false };
}

export function trimChecklistText(text: string): string {
  let start = 0;
  let end = text.length;
  while (start < end && paddingCharacter.test(text[start])) start++;
  while (end > start && paddingCharacter.test(text[end - 1])) end--;
  return text.slice(start, end);
}

function splitOutsideGroups(text: string, boundary: (index: number) => number): string[] {
  const parts: string[] = [];
  let start = 0;
  let quote = "";
  let depth = 0;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quote) {
      if (char === quote) quote = "";
      continue;
    }
    if (char === '"' || char === "“") quote = char === "“" ? "”" : '"';
    else if (char === "(" || char === "[") depth++;
    else if (char === ")" || char === "]") depth = Math.max(depth - 1, 0);
    else if (depth === 0) {
      const end = boundary(index);
      if (end < 0) continue;
      parts.push(text.slice(start, end));
      start = index + 1;
    }
  }
  parts.push(text.slice(start));
  return parts;
}

function sentences(text: string): string[] {
  return splitOutsideGroups(text, (index) => {
    const char = text[index];
    if (char === ";") return index;
    if (!".!?".includes(char) || !/\s/.test(text[index + 1] ?? "")) return -1;
    if (char === "." && abbreviation.test(text.slice(Math.max(0, index - 12), index + 1))) return -1;
    return index + 1;
  });
}

function listItems(sentence: string): string[] {
  const request = trimChecklistText(sentence).replace(greeting, "");
  const text = stripFiller(request);
  const isRequestList = requestList.test(request);
  const parts = splitOutsideGroups(text, (index) => {
    if (/^\sand\s$/i.test(text.slice(index - 3, index + 2))) {
      const next = text.slice(index + 1).trimStart();
      const current = text.slice(text.lastIndexOf(",", index) + 1, index - 2);
      if (actionStart.test(next) || (isRequestList && current.trim() && !groupedDetail.test(current))) return index - 2;
    }
    if (text[index] !== ",") return -1;
    const next = text[index + 1] ?? "";
    return /\d/.test(text[index - 1] ?? "") && /\d/.test(next) ? -1 : index;
  });
  const items: string[] = [];
  for (const part of parts) {
    const current = trimChecklistText(part);
    const previous = items[items.length - 1];
    if (previous && (attachedClause.test(current) || descriptionWord.test(previous) || /^(?:if possible|optional|later)$/i.test(previous))) {
      items[items.length - 1] = `${previous}, ${current}`;
    } else {
      items.push(items.length ? current.replace(/^and\s+/i, "") : current);
    }
  }
  return items.length > 1 ? items.map((item) => item.replace(/^(?:a|an)\s+/i, "").replace(/[.!]+$/, "")) : items;
}

function stripFiller(text: string): string {
  let cleaned = trimChecklistText(text);
  while (filler.test(cleaned)) cleaned = cleaned.replace(filler, "");
  return cleaned;
}

function cleanItem(text: string): string {
  const cleaned = stripFiller(text);
  if (!/[\p{L}\p{N}]/u.test(cleaned) || /^(?:(?:many\s+)?thanks|thank you|best regards)[.!?]*$/i.test(cleaned)) return "";
  return cleaned.replace(/^\p{Ll}/u, (letter) => letter.toUpperCase());
}

function guessPriority(text: string): ScopePriority {
  const wording = normalizeText(text).replace(/\bnot\s+(?:optional|urgent)\b/g, "");
  if (/\b(?:optional|if possible|later(?!\s+than\b))\b/.test(wording)) return "medium";
  if (/\b(?:urgent(?:ly)?|asap|highest priority)\b/.test(wording)) return "urgent";
  return "high";
}

export function draftChecklist(notes: string): DraftChecklistItem[] {
  const items = new Map<string, string>();
  for (const line of notes.split(/\r\n?|[\n\u2028\u2029]/)) {
    const withoutListMarker = trimChecklistText(line).replace(chatHeader, "").replace(listMarker, "");
    const text = trimChecklistText(withoutListMarker).replace(taskMarker, "");
    for (const sentence of sentences(text)) {
      for (const part of listItems(sentence)) {
        const item = cleanItem(part);
        const normalized = normalizeText(item).replace(/[.!]+$/, "");
        if (normalized && !items.has(normalized)) items.set(normalized, item);
      }
    }
  }

  return flagChecklistItems([...items.values()]).map((item) => ({ ...item, priority: guessPriority(item.text) }));
}

function normalizeText(text: string) {
  return text.replace(invisibleSpacing, "").trim().replace(/\s+/g, " ").toLowerCase();
}

export function flagChecklistItems(items: readonly string[]): Omit<DraftChecklistItem, "priority">[] {
  const affirmed = new Set<string>();
  const negated = new Set<string>();
  const entries = items.map((text) => {
    const normalized = normalizeText(text);
    const flags: DraftChecklistFlag[] = vagueWording.test(normalized) ? ["vague"] : [];
    if (normalized.endsWith("?")) return { text, flags, key: null };

    const signature = conflictSignature(normalized);
    (signature.negated ? negated : affirmed).add(signature.key);
    return { text, flags, key: signature.key };
  });

  return entries.map(({ text, flags, key }) => {
    if (key !== null && affirmed.has(key) && negated.has(key)) flags.push("conflict");
    return { text, flags };
  });
}
