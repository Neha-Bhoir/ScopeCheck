import { describe, expect, it } from "vitest";
import { addWork, dropItem, filterScope, getReadiness, getScopeCounts, lockBaseline, setItemStatus, type DraftScope } from "./scope";

const draft: DraftScope = {
  phase: "draft",
  items: [
    { id: "login", text: "Add login", priority: "high" },
    { id: "theme", text: "Add dark mode", priority: "medium" },
  ],
};
const report = { id: "report", text: "Export a report", priority: "high" } as const;
const addedAt = "2026-12-02T10:00:00.000Z";

describe("locking the baseline", () => {
  it("copies the draft items in order with their wording and priorities", () => {
    const scope = lockBaseline(draft);

    expect(scope).toEqual({
      phase: "locked",
      baseline: draft.items.map((item) => ({ ...item, status: "open" })),
      addedWork: [],
    });
    expect(scope.baseline[0]).not.toBe(draft.items[0]);
    expect(lockBaseline(scope)).toBe(scope);
  });

  it("rejects an empty draft", () => {
    expect(() => lockBaseline({ phase: "draft", items: [] })).toThrow(/empty/i);
    expect(() => lockBaseline({ ...draft, items: [{ ...report, text: " \t" }] })).toThrow(/text/i);
  });

  it("rejects duplicate IDs so changes can target exactly one item", () => {
    expect(() => lockBaseline({ ...draft, items: [draft.items[0], draft.items[0]] })).toThrow(/duplicate/i);
  });

  it("starts reused items open without importing their old history", () => {
    const scope = addWork(lockBaseline(draft), report, addedAt, "Original request");
    const oldItem = dropItem(scope, "report", "Deferred").addedWork[0];

    const newScope = lockBaseline({ phase: "draft", items: [oldItem] });
    const newRequest = addWork(lockBaseline(draft), oldItem, "2026-12-03T10:00:00.000Z");

    expect(newScope.baseline).toEqual([{ ...report, status: "open" }]);
    expect(newRequest.addedWork).toEqual([
      { ...report, status: "open", addedAt: "2026-12-03T10:00:00.000Z" },
    ]);
  });
});

describe("tracking scope after lock", () => {
  it("adds new work separately with a timestamp and optional reason", () => {
    const scope = lockBaseline(draft);
    const updated = addWork(scope, report, addedAt, " Client request ");

    expect(updated.baseline).toEqual(scope.baseline);
    expect(updated.addedWork).toEqual([
      { ...report, status: "open", addedAt, additionReason: "Client request" },
    ]);
    expect(scope.addedWork).toEqual([]);
    expect(addWork(scope, report, addedAt).addedWork[0]).not.toHaveProperty("additionReason");
  });

  it("rejects added work before lock and rejects IDs already in use", () => {
    const scope = lockBaseline(draft);

    expect(() => addWork(draft, report, addedAt)).toThrow(/lock/i);
    expect(() => addWork(scope, { ...report, id: "login" }, addedAt)).toThrow(/duplicate/i);
    expect(() => addWork(addWork(scope, report, addedAt), report, addedAt)).toThrow(/duplicate/i);
  });

  it("keeps a dropped baseline item in place and requires a reason", () => {
    const scope = lockBaseline(draft);
    const updated = dropItem(scope, "theme", " Deferred by the client ");

    expect(updated.baseline).toEqual([
      scope.baseline[0],
      { ...scope.baseline[1], status: "dropped", dropReason: "Deferred by the client" },
    ]);
    expect(scope.baseline[1].status).toBe("open");
    expect(() => dropItem(scope, "theme", " \t")).toThrow(/reason/i);
    expect(() => setItemStatus(updated, "theme", "open")).toThrow(/dropped/i);
  });

  it("can correct completion status and retains metadata when dropping added work", () => {
    const scope = addWork(lockBaseline(draft), report, addedAt, "Client request");
    const done = setItemStatus(scope, "report", "done");
    const reopened = setItemStatus(done, "report", "open");
    const dropped = dropItem(reopened, "report", "No longer needed");

    expect(done.addedWork[0].status).toBe("done");
    expect(reopened.addedWork[0].status).toBe("open");
    expect(dropped.addedWork[0]).toEqual({
      ...scope.addedWork[0], status: "dropped", dropReason: "No longer needed",
    });
    expect(() => dropItem(dropped, "report", "New reason")).toThrow(/dropped/i);
    expect(() => setItemStatus(reopened, "unknown", "done")).toThrow(/not found/i);
  });
});

describe("readiness", () => {
  it("counts Urgent, High, and Medium items equally across both parts of scope", () => {
    const scope = addWork(lockBaseline(draft), { ...report, priority: "urgent" }, addedAt);
    const themeDone = setItemStatus(scope, "theme", "done");
    const reportDone = setItemStatus(themeDone, "report", "done");

    expect(getReadiness(draft)).toEqual({ percentage: 0, label: "0%" });
    expect(getReadiness(themeDone)).toEqual({ percentage: 33, label: "33%" });
    expect(getReadiness(reportDone)).toEqual({ percentage: 67, label: "67%" });
    expect(getReadiness(dropItem(reportDone, "login", "Deferred"))).toEqual({ percentage: 100, label: "100%" });
  });

  it("shows No items to track for an empty draft or when all work is dropped", () => {
    let scope = addWork(lockBaseline(draft), report, addedAt);
    for (const id of ["login", "theme", "report"]) {
      scope = dropItem(scope, id, "Deferred");
    }

    const empty = { percentage: null, label: "No items to track" };
    expect(getReadiness({ phase: "draft", items: [] })).toEqual(empty);
    expect(getReadiness(scope)).toEqual(empty);
  });
});

describe("dashboard counts", () => {
  it("counts all draft items as open and starts added work at zero", () => {
    expect(getScopeCounts(draft)).toEqual({
      original: { done: 0, open: 2, dropped: 0 },
      added: { done: 0, open: 0, dropped: 0 },
    });
  });

  it("keeps done, open, and dropped counts separate across both parts of scope", () => {
    const scope = addWork(lockBaseline(draft), report, addedAt);
    const done = setItemStatus(scope, "login", "done");
    const dropped = dropItem(done, "theme", "Deferred");

    expect(getScopeCounts(dropped)).toEqual({
      original: { done: 1, open: 0, dropped: 1 },
      added: { done: 0, open: 1, dropped: 0 },
    });
  });
});

describe("scope filters", () => {
  const scope = addWork(lockBaseline(draft), report, addedAt);

  it("shows open work and narrows Urgent and High items without counting done, dropped, or wrapped items", () => {
    const added = addWork(scope, { id: "optional", text: "Add a theme", priority: "medium" }, addedAt);
    const urgent = addWork(added, { id: "urgent", text: "Fix checkout", priority: "urgent" }, addedAt);
    const updated = dropItem(setItemStatus(urgent, "login", "done"), "theme", "Deferred");
    expect(filterScope(updated, "open", false).added.map((item) => item.id)).toEqual([report.id, "optional", "urgent"]);
    expect(filterScope(updated, "open-priority", false).added.map((item) => item.id)).toEqual([report.id, "urgent"]);
    expect(filterScope(updated, "open-priority", true)).toEqual({ original: [], added: [] });
  });

  it("includes the right scope sections for all, original, and added work", () => {
    expect(filterScope(scope, "all", false)).toEqual({ original: scope.baseline, added: scope.addedWork });
    expect(filterScope(scope, "original", false)).toEqual({ original: scope.baseline, added: [] });
    expect(filterScope(scope, "added", false)).toEqual({ original: [], added: scope.addedWork });
  });

  it("only counts open items as missed after wrap-up and keeps dropped work separate", () => {
    const done = setItemStatus(scope, "login", "done");
    const dropped = dropItem(done, "theme", "Deferred");

    expect(filterScope(dropped, "missed", false)).toEqual({ original: [], added: [] });
    expect(filterScope(dropped, "missed", true)).toEqual({ original: [], added: dropped.addedWork });
    expect(filterScope(dropped, "dropped", true)).toEqual({ original: [dropped.baseline[1]], added: [] });
  });
});
