import { describe, expect, it } from "vitest";
import { exportJson, exportMarkdown } from "./export";
import { createProject } from "./projects";
import { addWork, dropItem, lockBaseline, setItemStatus } from "./scope";

const draft = createProject("Booking [pilot]", "- Add calendar\n- Confirm refund rules\n- Add SMS");
const baseline = lockBaseline(draft.scope);
const done = setItemStatus(baseline, baseline.baseline[0].id, "done");
const dropped = dropItem(done, baseline.baseline[2].id, "Client deferred it");
const added = addWork(dropped, { id: "csv", text: "Export a CSV", priority: "nice-to-have" }, "2026-12-02T10:00:00.000Z", "Support request");
const project = { ...draft, scope: added };

describe("wrap-up exports", () => {
  it("summarizes readiness and reports done, missed, and dropped items separately for each scope", () => {
    const markdown = exportMarkdown(project);
    const [original, extra] = markdown.split("## Added work");

    expect(original).toContain("# Booking \\[pilot\\]");
    expect(original).toContain("Readiness 33%");
    expect(original).toContain("## Original scope");
    expect(original).toContain("Done 1 · Missed 1 · Dropped 1");
    expect(original).toContain("**Done** — Add calendar (must-have)");
    expect(original).toContain("**Missed** — Confirm refund rules (must-have)");
    expect(original).toContain("**Dropped** — Add SMS (must-have) · Client deferred it");
    expect(extra).toContain("Done 0 · Missed 1 · Dropped 0");
    expect(extra).toContain("**Missed** — Export a CSV (nice-to-have)");
    expect(extra).toContain("2026-12-02T10:00:00.000Z");
    expect(extra).toContain("Support request");
  });

  it("handles a draft and a wrap-up with nothing to track", () => {
    expect(() => exportMarkdown(draft)).toThrow(/lock/i);
    const allDropped = baseline.baseline.reduce(
      (scope, item) => dropItem(scope, item.id, "Deferred"),
      baseline,
    );
    const summary = exportMarkdown({ ...draft, scope: allDropped });

    expect(summary).toContain("No items to track");
    expect(summary).toContain("No items in this section.");
  });

  it("keeps original notes and both kinds of work in a versioned JSON backup", () => {
    expect(JSON.parse(exportJson(project))).toEqual({ version: 1, project });
  });
});
