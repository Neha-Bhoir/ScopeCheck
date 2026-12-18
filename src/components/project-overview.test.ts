import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { applyProjectAction, createProject, type Project } from "../lib/projects";
import { createDemoProjects } from "../lib/pro";
import { ProjectOverview } from "./project-overview";
import { WorkspaceDialog } from "./workspace-dialog";

const at = "2026-12-03T11:00:00Z";
const renderOverview = (project: Project) => renderToStaticMarkup(createElement(ProjectOverview, {
  project,
  aiEnabled: true,
  onAction: () => undefined,
  onDelete: () => undefined,
}));
const renderWarning = (project: Project) => renderToStaticMarkup(createElement(WorkspaceDialog, {
  project,
  state: { type: "wrap-up" },
  onAction: () => undefined,
  onDelete: () => undefined,
  onClose: () => undefined,
}));

it("shows locked Pro controls alongside Free actions and read-only history", () => {
  const [delivery, draft, wrapped] = createDemoProjects().projects;
  const draftHtml = renderOverview(draft);
  expect(draftHtml).not.toContain(">Generate checklist</button>");
  expect(draftHtml).toContain("AI uses left");
  expect(draftHtml).toContain("Generate with AI");
  expect(draftHtml).toContain("Manual checklist");
  expect(draftHtml).toContain("pro-feature-lock");
  expect(draftHtml).not.toContain("₹99");
  expect(draftHtml).toContain("Generating replaces");
  expect(draftHtml).not.toContain("Gemini");
  expect(draftHtml).not.toContain('type="file"');
  const history = renderOverview(delivery);
  expect(history).toMatch(/aria-hidden="true"[^>]*><\/span> In delivery/);
  expect(history).toContain("Audit timeline");
  expect(history).toContain("Scope added");
  expect(history).not.toContain("Mark done Add biometric sign-in");
  const exports = renderOverview(wrapped);
  expect(exports).toContain("Copy Markdown summary");
  expect(exports).toContain("Download JSON");
  expect(exports).toContain("Download CSV");
  expect(exports).not.toContain('class="signoff-print"');
  const demo = renderToStaticMarkup(createElement(ProjectOverview, {
    project: wrapped, pro: true, onAction: () => undefined, onDelete: () => undefined,
  }));
  expect(demo).toContain('class="signoff-print"');
  expect(demo).not.toContain("pro-feature-lock");
});

it("protects preset projects in every stage and names the project in the confirmation", () => {
  for (const project of createDemoProjects().projects) {
    expect(renderOverview(project)).toContain("Edit this project");
    expect(renderOverview(project)).not.toContain("Delete project");
  }
  const project = createProject("Client site");
  expect(renderOverview(project)).toContain('aria-label="Delete project"');
  expect(renderOverview(project)).not.toContain("Delete project</button>");
  const html = renderToStaticMarkup(createElement(WorkspaceDialog, {
    project,
    state: { type: "delete-project" },
    onAction: () => undefined,
    onDelete: () => undefined,
    onClose: () => undefined,
  }));
  expect(html).toContain("Delete project?");
  expect(html).toContain("<strong>Client site</strong>");
  expect(html).toContain("This action is permanent.");
});

it("keeps notes visible and disables baseline locking when the draft has no items", () => {
  const project = applyProjectAction(createProject("Studio"), { type: "save-notes", notes: "   " });
  const html = renderOverview(project);

  expect(html).toMatch(/<button[^>]*disabled[^>]*>Lock baseline<\/button>/);
  expect(html).toContain("Original notes");
  expect(html).toContain("Generate with AI");
  expect(html).toContain("No items to track");
});

it("shows dropped work in both histories without a progress bar or missed warning", () => {
  const draft = createProject("Studio", "- Add a booking form");
  if (draft.scope.phase !== "draft") throw new Error("Expected draft");
  const scope = applyProjectAction(draft, { type: "lock" });
  const extra = applyProjectAction(scope, { type: "add-work", id: "print", text: "Print schedules", priority: "medium", at });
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

it("uses a compact requirement input and a themed priority selector in the manual dialog", () => {
  const html = renderToStaticMarkup(createElement(WorkspaceDialog, {
    project: createProject("Client site"),
    state: { type: "manual-checklist" },
    onAction: () => undefined,
    onDelete: () => undefined,
    onClose: () => undefined,
  }));
  expect(html).toMatch(/<input[^>]*name="text"/);
  expect(html).toMatch(/<select[^>]*name="priority"[^>]*class="[^"]*priority-select/);
  expect(html).toContain(">Add item</button>");
});
