export type DraftChecklistFlag = "vague" | "conflict";

export type DraftChecklistItem = {
  text: string;
  flags: DraftChecklistFlag[];
};

const listMarker = /^(?:[•‣▪◦]\s*|(?:[-*+–—]|\d+[.)]|\(\d+\))(?:\s+|$))/u;
const taskMarker = /^\[[ x]\](?:\s+|$)/i;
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

export function draftChecklist(notes: string): DraftChecklistItem[] {
  const items = new Map<string, string>();
  for (const line of notes.split(/\r\n?|\n/)) {
    const text = line.trim().replace(listMarker, "").replace(taskMarker, "").trim();
    const normalized = text.replace(/\s+/g, " ").toLowerCase();
    if (normalized && !items.has(normalized)) {
      items.set(normalized, text);
    }
  }

  const affirmed = new Set<string>();
  const negated = new Set<string>();
  const entries = Array.from(items, ([normalized, text]) => {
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
