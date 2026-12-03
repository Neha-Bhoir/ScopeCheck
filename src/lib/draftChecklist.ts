export type DraftChecklistFlag = "vague" | "conflict";

export type DraftChecklistItem = {
  text: string;
  flags: DraftChecklistFlag[];
};

const listMarker = /^(?:[•‣▪◦]\s*|(?:[-*+–—]|\d+[.)]|\(\d+\))(?:\s+|$))/u;
const taskMarker = /^\[[ x]\](?:\s+|$)/i;
const paddingCharacter = /[\s\u200B\u2060]/;
const invisibleSpacing = /[\u200B\u2060\uFEFF]/g;
const vagueWording = /^(?:maybe|perhaps)\b|\b(?:tbd|to be (?:decided|determined|confirmed)|as needed|if possible|or similar)\b|(?:\?|\betc\.?)$/i;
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

export function draftChecklist(notes: string): DraftChecklistItem[] {
  const items = new Map<string, string>();
  for (const line of notes.split(/\r\n?|[\n\u2028\u2029]/)) {
    const withoutListMarker = trimChecklistText(line).replace(listMarker, "");
    const text = trimChecklistText(trimChecklistText(withoutListMarker).replace(taskMarker, ""));
    const normalized = normalizeText(text);
    if (normalized && !items.has(normalized)) {
      items.set(normalized, text);
    }
  }

  return flagChecklistItems([...items.values()]);
}

function normalizeText(text: string) {
  return text.replace(invisibleSpacing, "").trim().replace(/\s+/g, " ").toLowerCase();
}

export function flagChecklistItems(items: readonly string[]): DraftChecklistItem[] {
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
