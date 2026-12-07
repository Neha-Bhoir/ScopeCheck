import type { Project } from "./projects";
import { dropItem, type AddedScopeItem } from "./scope";

export const currencies = ["USD", "INR", "EUR", "GBP"] as const;
export type Currency = typeof currencies[number];
export type ChangeDecision = "approved" | "deferred";
export type ScopeDetails = { hourlyRate?: number; currency?: Currency; decisions?: Readonly<Record<string, ChangeDecision>> };
const maxRate = 1_000_000;
const workingDayHours = 8;

function validRate(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= maxRate;
}

function isCurrency(value: unknown): value is Currency {
  return currencies.some((currency) => currency === value);
}

export function validScopeDetails(value: unknown): value is ScopeDetails {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const { hourlyRate, currency, decisions } = value as Record<string, unknown>;
  return (hourlyRate === undefined || validRate(hourlyRate)) && (currency === undefined || isCurrency(currency))
    && (decisions === undefined || (typeof decisions === "object" && decisions !== null && !Array.isArray(decisions)
      && Object.values(decisions).every((decision) => decision === "approved" || decision === "deferred")));
}

export function setScopeRate(project: Project, hourlyRate: number | null, currency: Currency): Project {
  if ((hourlyRate !== null && !validRate(hourlyRate)) || !isCurrency(currency)) throw Error("Enter a valid hourly rate up to 1,000,000 and choose a currency.");
  return { ...project, scopeDetails: { ...project.scopeDetails, currency, hourlyRate: hourlyRate ?? undefined } };
}

export function changeDecision(project: Project, id: string) {
  const decisions = project.scopeDetails?.decisions;
  return decisions && Object.hasOwn(decisions, id) ? decisions[id] : undefined;
}

export function reviewScopeChange(project: Project, id: string, decision: ChangeDecision): Project {
  if (project.scope.phase !== "locked" || project.wrappedAt) throw Error("Review changes before wrapping up a locked project.");
  const item = project.scope.addedWork.find((entry) => entry.id === id);
  if (!item) throw Error("Change request not found.");
  if (changeDecision(project, id)) throw Error("This request has already been reviewed.");
  if (item.status === "dropped" || (item.status === "done" && decision === "deferred")) throw Error("This request can no longer be changed in the inbox.");
  return {
    ...project,
    scope: decision === "deferred" ? dropItem(project.scope, id, "Deferred to Phase 2") : project.scope,
    scopeDetails: { ...project.scopeDetails, decisions: { ...project.scopeDetails?.decisions, [id]: decision } },
  };
}

export function scopeDiff(project: Project) {
  if (project.scope.phase !== "locked") return { before: [], after: [], removed: [], added: [] };
  const { baseline, addedWork } = project.scope;
  return {
    before: baseline.map(({ id, text, priority }) => ({ id, text, priority })),
    after: [...baseline, ...addedWork].filter((item) => item.status !== "dropped"),
    removed: baseline.filter((item) => item.status === "dropped"),
    added: addedWork.map((item) => ({ item, decision: changeDecision(project, item.id) })),
  };
}

export function scopeImpact(project: Project, onlyItem?: AddedScopeItem) {
  const hours = project.tracking?.hours ?? {};
  const additions = project.scope.phase === "locked" ? project.scope.addedWork : [];
  const addedHours = Math.round(additions.reduce((sum, item) => sum + (item.status !== "dropped"
    && (!onlyItem || item.id === onlyItem.id) && Object.hasOwn(hours, item.id) ? hours[item.id] : 0), 0) * 100) / 100;
  const rate = project.scopeDetails?.hourlyRate;
  const cents = rate === undefined ? null : Math.round(Math.round(addedHours * 100) * Math.round(rate * 100) / 100);
  return { addedHours, days: Math.round(addedHours / workingDayHours * 100) / 100,
    cost: cents === null ? null : cents / 100, currency: project.scopeDetails?.currency ?? "USD" };
}

export function clarifyWording(text: string): string[] {
  const prompts = [
    [/\b(?:fast|quick|responsive)\b/i, "What load time or response time should we measure, and under what conditions?"],
    [/\b(?:modern|clean|attractive)\b/i, "Which visual references or design rules should the result follow?"],
    [/\buser[- ]friendly\b/i, "Which task should users complete, and how will we tell that it is easy enough?"],
  ] as const;
  const questions = prompts.filter(([pattern]) => pattern.test(text)).map(([, question]) => question);
  return questions.length ? questions : ["What should be delivered, and what will the client check before accepting it?"];
}
