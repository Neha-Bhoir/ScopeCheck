import { loadSampleProjects, type Project, type ProjectData } from "./projects";
import type { AddedScopeItem, ScopeItem, ScopeItemInput } from "./scope";

export const STORAGE_KEY = "scopecheck:projects";
const STORAGE_VERSION = 1;

type ProjectStorage = Pick<Storage, "getItem" | "setItem">;
type LoadResult =
  | { ok: true; data: ProjectData }
  | { ok: false; reason: "unavailable" | "invalid" };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonblank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isItem(value: unknown): value is ScopeItemInput & Record<string, unknown> {
  return isRecord(value) && isNonblank(value.id) && isNonblank(value.text)
    && (value.priority === "must-have" || value.priority === "nice-to-have");
}

function isDraftItem(value: unknown): boolean {
  return isItem(value) && (value.flags === undefined || (Array.isArray(value.flags)
    && value.flags.every((flag: unknown) => flag === "vague" || flag === "conflict")));
}

function isTrackedItem(value: unknown): value is ScopeItem & Record<string, unknown> {
  if (!isItem(value)) return false;
  if (value.status === "dropped") return isNonblank(value.dropReason);
  return (value.status === "open" || value.status === "done") && value.dropReason === undefined;
}

function isAddedItem(value: unknown): value is AddedScopeItem {
  return isTrackedItem(value) && isNonblank(value.addedAt)
    && (value.additionReason === undefined || isNonblank(value.additionReason));
}

function isProject(value: unknown): value is Project {
  if (!isRecord(value) || !isNonblank(value.id) || !isNonblank(value.title)
    || typeof value.notes !== "string" || !isNonblank(value.createdAt) || !isRecord(value.scope)) {
    return false;
  }

  const scope = value.scope;
  if (scope.phase === "draft") return Array.isArray(scope.items) && scope.items.every(isDraftItem);
  return scope.phase === "locked" && Array.isArray(scope.baseline) && scope.baseline.length > 0
    && scope.baseline.every(isTrackedItem) && Array.isArray(scope.addedWork) && scope.addedWork.every(isAddedItem);
}

function decodeProjects(raw: string): ProjectData | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!isRecord(value) || value.version !== STORAGE_VERSION || typeof value.samplesLoaded !== "boolean"
    || !Array.isArray(value.projects) || !value.projects.every(isProject)) {
    return null;
  }
  return { projects: value.projects, samplesLoaded: value.samplesLoaded };
}

function browserStorage(): ProjectStorage | undefined {
  return typeof window === "undefined" ? undefined : window.localStorage;
}

function readProjects(storage: ProjectStorage): ProjectData | null {
  const raw = storage.getItem(STORAGE_KEY);
  return raw === null ? { projects: [], samplesLoaded: false } : decodeProjects(raw);
}

function storeProjects(storage: ProjectStorage, data: ProjectData) {
  storage.setItem(STORAGE_KEY, JSON.stringify({ ...data, version: STORAGE_VERSION }));
}

export function loadProjects(storage?: ProjectStorage): LoadResult {
  try {
    const target = storage ?? browserStorage();
    if (!target) return { ok: false, reason: "unavailable" };

    const data = readProjects(target);
    if (!data) return { ok: false, reason: "invalid" };
    if (data.samplesLoaded) return { ok: true, data };

    const seeded = loadSampleProjects(data);
    storeProjects(target, seeded);
    return { ok: true, data: seeded };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

export function saveProjects(data: ProjectData, storage?: ProjectStorage): boolean {
  try {
    const target = storage ?? browserStorage();
    if (!target) return false;

    const current = readProjects(target);
    if (!current) return false;

    storeProjects(target, { ...data, samplesLoaded: current.samplesLoaded || data.samplesLoaded });
    return true;
  } catch {
    return false;
  }
}
