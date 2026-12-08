import type { DraftChecklistFlag } from "./draftChecklist";

export const scopePriorities = ["urgent", "high", "medium"] as const;
export type ScopePriority = typeof scopePriorities[number];
export const priorityLabels: Record<ScopePriority, string> = { urgent: "Urgent", high: "High", medium: "Medium" };

export function isScopePriority(value: unknown): value is ScopePriority {
  return scopePriorities.some((priority) => priority === value);
}

export type ScopeItemInput = {
  readonly id: string;
  readonly text: string;
  readonly priority: ScopePriority;
  readonly flags?: readonly DraftChecklistFlag[];
};

type ActiveStatus = "open" | "done";

export type ScopeItem = ScopeItemInput & {
  readonly status: ActiveStatus | "dropped";
  readonly dropReason?: string;
};

export type AddedScopeItem = ScopeItem & {
  readonly addedAt: string;
  readonly additionReason?: string;
};

export type DraftScope = {
  readonly phase: "draft";
  readonly items: readonly ScopeItemInput[];
};

export type LockedScope = {
  readonly phase: "locked";
  readonly baseline: readonly ScopeItem[];
  readonly addedWork: readonly AddedScopeItem[];
};

export type Scope = DraftScope | LockedScope;

function openItem({ id, text, priority }: ScopeItemInput): ScopeItem {
  if (!id.trim() || !text.trim()) {
    throw new Error("Scope items require an ID and text.");
  }
  return { id, text, priority, status: "open" };
}

function requireLocked(scope: Scope): LockedScope {
  if (scope.phase !== "locked") {
    throw new Error("Lock the baseline before tracking changes.");
  }
  return scope;
}

function findItem(scope: LockedScope, id: string): ScopeItem | undefined {
  return scope.baseline.find((item) => item.id === id)
    ?? scope.addedWork.find((item) => item.id === id);
}

export function lockBaseline(scope: Scope): LockedScope {
  if (scope.phase === "locked") return scope;
  if (scope.items.length === 0) throw new Error("Cannot lock an empty checklist.");

  const ids = new Set<string>();
  const baseline = scope.items.map((item) => {
    if (ids.has(item.id)) throw new Error(`Duplicate scope item ID: ${item.id}`);
    ids.add(item.id);
    return { ...openItem(item), ...(item.flags?.length ? { flags: [...item.flags] } : {}) };
  });

  return { phase: "locked", baseline, addedWork: [] };
}

export function addWork(scope: Scope, item: ScopeItemInput, addedAt: string, reason?: string): LockedScope {
  const locked = requireLocked(scope);
  if (findItem(locked, item.id)) throw new Error(`Duplicate scope item ID: ${item.id}`);

  const additionReason = reason?.trim();
  const addedItem: AddedScopeItem = {
    ...openItem(item),
    addedAt,
    ...(additionReason ? { additionReason } : {}),
  };
  return { ...locked, addedWork: [...locked.addedWork, addedItem] };
}

function updateItem(
  scope: Scope,
  id: string,
  change: { status: ActiveStatus } | { status: "dropped"; dropReason: string },
): LockedScope {
  const locked = requireLocked(scope);
  const current = findItem(locked, id);
  if (!current) throw new Error(`Scope item not found: ${id}`);
  if (current.status === "dropped") throw new Error("A dropped scope item cannot be changed.");

  return {
    ...locked,
    baseline: locked.baseline.map((item) => item.id === id ? { ...item, ...change } : item),
    addedWork: locked.addedWork.map((item) => item.id === id ? { ...item, ...change } : item),
  };
}

export function setItemStatus(scope: Scope, id: string, status: ActiveStatus): LockedScope {
  return updateItem(scope, id, { status });
}

export function dropItem(scope: Scope, id: string, reason: string): LockedScope {
  const dropReason = reason.trim();
  if (!dropReason) throw new Error("Dropping a scope item requires a reason.");
  return updateItem(scope, id, { status: "dropped", dropReason });
}

export type ScopeCounts = Record<ScopeItem["status"], number>;

export type ScopeFilter = "all" | "original" | "added" | "open" | "open-priority" | "missed" | "dropped";

export function filterScope(scope: LockedScope, filter: ScopeFilter, wrapped: boolean): {
  original: readonly ScopeItem[];
  added: readonly AddedScopeItem[];
} {
  switch (filter) {
    case "all": return { original: scope.baseline, added: scope.addedWork };
    case "original": return { original: scope.baseline, added: [] };
    case "added": return { original: [], added: scope.addedWork };
    case "open":
    case "open-priority": {
      if (wrapped) return { original: [], added: [] };
      const matches = (item: ScopeItem) => item.status === "open" && (filter === "open" || item.priority !== "medium");
      return { original: scope.baseline.filter(matches), added: scope.addedWork.filter(matches) };
    }
    case "missed":
      if (!wrapped) return { original: [], added: [] };
      return {
        original: scope.baseline.filter((item) => item.status === "open"),
        added: scope.addedWork.filter((item) => item.status === "open"),
      };
    case "dropped":
      return {
        original: scope.baseline.filter((item) => item.status === "dropped"),
        added: scope.addedWork.filter((item) => item.status === "dropped"),
      };
  }
}

function countItems(items: readonly ScopeItem[]): ScopeCounts {
  const counts = { done: 0, open: 0, dropped: 0 };
  for (const item of items) counts[item.status]++;
  return counts;
}

export function getScopeCounts(scope: Scope): { original: ScopeCounts; added: ScopeCounts } {
  if (scope.phase === "draft") {
    return {
      original: { done: 0, open: scope.items.length, dropped: 0 },
      added: { done: 0, open: 0, dropped: 0 },
    };
  }
  return { original: countItems(scope.baseline), added: countItems(scope.addedWork) };
}

export function getReadiness(scope: Scope): { percentage: number | null; label: string } {
  const { original, added } = getScopeCounts(scope);
  const done = original.done + added.done;
  const total = done + original.open + added.open;
  if (total === 0) return { percentage: null, label: "No items to track" };
  const percentage = Math.round(100 * done / total);
  return { percentage, label: `${percentage}%` };
}
