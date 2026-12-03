import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { applyProjectAction, createProject, type Project } from "../lib/projects";
import { ProjectOverview } from "./project-overview";
import { WorkspaceDialog } from "./workspace-dialog";

const at = "2026-12-03T11:00:00Z";
const renderOverview = (project: Project) => renderToStaticMarkup(createElement(ProjectOverview, {
  project,
  onAction: () => undefined,
}));
const renderWarning = (project: Project) => renderToStaticMarkup(createElement(WorkspaceDialog, {
  project,
  state: { type: "wrap-up" },
  onAction: () => undefined,
  onClose: () => undefined,
}));

it("keeps notes visible and disables baseline locking when the draft has no items", () => {
  const project = applyProjectAction(createProject("Studio"), { type: "save-notes", notes: "   " });
  const html = renderOverview(project);

  expect(html).toMatch(/<button[^>]*disabled[^>]*>Lock baseline<\/button>/);
  expect(html).toContain("Original notes");
  expect(html).toContain("Generate checklist");
  expect(html).toContain("No items to track");
});

it("shows dropped work in both histories without a progress bar or missed warning", () => {
  const draft = createProject("Studio", "- Add a booking form");
  if (draft.scope.phase !== "draft") throw new Error("Expected draft");
  const scope = applyProjectAction(draft, { type: "lock" });
  const extra = applyProjectAction(scope, { type: "add-work", id: "print", text: "Print schedules", priority: "nice-to-have", at });
  const droppedOriginal = applyProjectAction(extra, { type: "drop-item", id: draft.scope.items[0].id, reason: "Use a phone line" });
  const allDropped = applyProjectAction(droppedOriginal, { type: "drop-item", id: "print", reason: "Use digital schedules" });
  const html = renderOverview(allDropped);

  expect(html).toContain("No items to track");
  expect(html).not.toContain("<progress");
  expect(html).toContain("Use a phone line");
  expect(html).toContain("Use digital schedules");
  expect(renderWarning(allDropped)).toContain("There are no open items.");
});

it("puts reopened work back in the warning and displays it as missed only after confirming", () => {
  const draft = createProject("Studio", "- Add a booking form");
  if (draft.scope.phase !== "draft") throw new Error("Expected draft");
  const id = draft.scope.items[0].id;
  const locked = applyProjectAction(draft, { type: "lock" });
  const done = applyProjectAction(locked, { type: "set-status", id, status: "done" });
  const open = applyProjectAction(done, { type: "set-status", id, status: "open" });

  expect(renderWarning(done)).toContain("There are no open items.");
  expect(renderWarning(open)).toContain("1 open item will count as missed.");
  expect(renderWarning(open)).toContain("Add a booking form");
  expect(renderOverview(open)).toContain("Mark done Add a booking form");
  const wrapped = applyProjectAction(open, { type: "wrap-up", at });
  expect(renderOverview(wrapped)).toContain("Wrap-up exports");
  expect(renderOverview(wrapped)).toMatch(/<dt[^>]*>Missed<\/dt><dd[^>]*>1<\/dd>/);
  expect(renderOverview(wrapped)).not.toContain("Mark done Add a booking form");
});
