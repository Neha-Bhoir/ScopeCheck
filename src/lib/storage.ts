import { isPreset, loadSampleProjects, type Project, type ProjectData, type ProjectDraftItem } from "./projects";
import { isScopePriority, type AddedScopeItem, type ScopeItem, type ScopeItemInput } from "./scope";
import { validTracking } from "./pro";
import { validScopeDetails } from "./advanced-scope";
import { validTemplate } from "./workspace-ux";
import { isDeliveryDate } from "./delivery-date";

export const STORAGE_KEY = "scopecheck:projects";
const STORAGE_VERSION = 1;

export type ProjectStorage = Pick<Storage, "getItem" | "setItem">;
type LoadResult =
  | { ok: true; data: ProjectData }
  | { ok: false; reason: "unavailable" | "invalid" };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonblank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isTimestamp(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function isItem(value: unknown): value is ScopeItemInput & Record<string, unknown> {
  return isRecord(value) && isNonblank(value.id) && isNonblank(value.text)
    && isScopePriority(value.priority)
    && (value.flags === undefined || (Array.isArray(value.flags)
      && value.flags.every((flag: unknown) => flag === "vague" || flag === "conflict")));
}

function isDraftItem(value: unknown): value is ProjectDraftItem {
  return isItem(value);
}

function hasUniqueIds(items: readonly { id: string }[]): boolean {
  return new Set(items.map((item) => item.id)).size === items.length;
}

function isTrackedItem(value: unknown): value is ScopeItem & Record<string, unknown> {
  if (!isItem(value)) return false;
  if (value.status === "dropped") return isNonblank(value.dropReason);
  return (value.status === "open" || value.status === "done") && value.dropReason === undefined;
}

function isAddedItem(value: unknown): value is AddedScopeItem {
  return isTrackedItem(value) && isTimestamp(value.addedAt)
    && (value.additionReason === undefined || isNonblank(value.additionReason));
}

function isProject(value: unknown): value is Project {
  if (!isRecord(value) || !isNonblank(value.id) || !isNonblank(value.title)
    || typeof value.notes !== "string" || !isTimestamp(value.createdAt) || !isRecord(value.scope)) {
    return false;
  }

  if (value.preset !== undefined && value.preset !== true) return false;
  if (value.deliveryDate !== undefined && !isDeliveryDate(value.deliveryDate)) return false;
  const scope = value.scope;
  if (value.tracking !== undefined && !validTracking(value.tracking)) return false;
  if (value.scopeDetails !== undefined && !validScopeDetails(value.scopeDetails)) return false;
  if (value.wrappedAt !== undefined && (scope.phase !== "locked" || !isTimestamp(value.wrappedAt))) return false;
  if (scope.phase === "draft") {
    return Array.isArray(scope.items) && scope.items.every(isDraftItem) && hasUniqueIds(scope.items);
  }
  return scope.phase === "locked" && Array.isArray(scope.baseline) && scope.baseline.length > 0
    && scope.baseline.every(isTrackedItem) && Array.isArray(scope.addedWork) && scope.addedWork.every(isAddedItem)
    && hasUniqueIds([...scope.baseline, ...scope.addedWork]);
}

export function isProjectData(value: unknown): value is ProjectData {
  return isRecord(value) && typeof value.samplesLoaded === "boolean" && Array.isArray(value.projects)
    && value.projects.every(isProject) && hasUniqueIds(value.projects)
    && (value.demoStagesLoaded === undefined || typeof value.demoStagesLoaded === "boolean")
    && (value.templates === undefined || (Array.isArray(value.templates) && value.templates.every(validTemplate) && hasUniqueIds(value.templates)));
}

function migratePriorities(projects: unknown[]) {
  for (const project of projects) {
    if (!isRecord(project) || !isRecord(project.scope)) continue;
    const scope = project.scope;
    const lists = scope.phase === "draft" ? [scope.items] : [scope.baseline, scope.addedWork];
    for (const items of lists) {
      if (!Array.isArray(items)) continue;
      for (const item of items) {
        if (!isRecord(item)) continue;
        if (item.priority === "must-have") item.priority = "high";
        if (item.priority === "nice-to-have") item.priority = "medium";
      }
    }
  }
}

export function decodeProjects(raw: string): ProjectData | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!isRecord(value) || value.version !== STORAGE_VERSION || !Array.isArray(value.projects)) return null;
  migratePriorities(value.projects);
  if (!isProjectData(value)) return null;
  const { projects, samplesLoaded, templates, demoStagesLoaded } = value;
  return { projects, samplesLoaded, ...(templates === undefined ? {} : { templates }),
    ...(demoStagesLoaded === undefined ? {} : { demoStagesLoaded }) };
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
    if (!isProjectData(data)) return false;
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

export function updateStoredProjects(
  update: (current: ProjectData) => ProjectData,
  storage?: ProjectStorage,
): ProjectData | null {
  const current = loadProjects(storage);
  if (!current.ok) return null;

  const next = update(current.data);
  return saveProjects(next, storage) ? next : null;
}

export function deleteStoredProject(id: string, storage?: ProjectStorage): ProjectData | null {
  const current = loadProjects(storage);
  if (!current.ok || current.data.projects.some((project) => project.id === id && isPreset(project))) return null;
  const next = { ...current.data, projects: current.data.projects.filter((project) => project.id !== id) };
  return saveProjects(next, storage) ? next : null;
}
