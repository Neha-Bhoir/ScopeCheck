import { describe, expect, it } from "vitest";
import { readDraftSuggestions } from "./ai-draft";
import { applyProjectAction, createProject } from "./projects";

describe("AI draft suggestions", () => {
  it("validates grouped details, optional work, Hindi text and flags, and merges equivalent rows", () => {
    const items = [
      { text: "Homepage with a modern design", priority: "high", flags: ["vague"] },
      { text: "Contact form with name and email", priority: "high", flags: [] },
      { text: "Login", priority: "high", flags: [] },
      { text: "Dark mode", priority: "medium", flags: [] },
      { text: " contact  form with name and email. ", priority: "high", flags: [] },
      { text: "लॉगिन अनिवार्य रखें", priority: "high", flags: ["conflict"] },
      { text: "लॉगिन अनिवार्य न रखें", priority: "high", flags: ["conflict"] },
    ];
    expect(readDraftSuggestions({ items })).toEqual(items.filter((_, index) => index !== 4));
  });

  it.each([null, { items: [{}] }, { items: [{ text: " ", priority: "high", flags: [] }] },
    { items: [{ text: "x".repeat(301), priority: "high", flags: [] }] },
    { items: [{ text: "Login", priority: "unknown", flags: [] }] },
    { items: [{ text: "Login", priority: "high", flags: ["unknown"] }] },
    { items: [{ text: "Login", priority: "high", flags: [], id: "model-generated-id" }] },
  ])("rejects invalid provider output", (value) => expect(readDraftSuggestions(value)).toBeNull());

  it("keeps the highest priority when merging duplicated requirements", () => {
    const items = [
      { text: "Fix login", priority: "medium", flags: [] },
      { text: "fix login.", priority: "urgent", flags: ["vague"] },
      { text: "FIX LOGIN", priority: "high", flags: [] },
    ];
    expect(readDraftSuggestions({ items })).toEqual([{ text: "Fix login", priority: "urgent", flags: ["vague"] }]);
  });

  it("preserves original notes and rejects results for newer notes, newer drafts, or a locked baseline", () => {
    const project = createProject("Portal", "Hi Priya, we need login\n");
    if (project.scope.phase !== "draft") throw new Error("Expected draft");
    const action = {
      type: "apply-ai-draft" as const,
      notes: project.notes,
      expectedItems: project.scope.items,
      items: [{ text: "Login", priority: "medium" as const, flags: ["conflict" as const] }],
    };
    const next = applyProjectAction(project, action);
    expect(next.notes).toBe(project.notes);
    expect(next.scope).toMatchObject({ items: [{ ...action.items[0], id: expect.any(String) }] });
    expect(() => applyProjectAction({ ...project, notes: "New notes" }, action)).toThrow(/changed/i);
    expect(() => applyProjectAction(next, action)).toThrow(/changed/i);
    expect(() => applyProjectAction(applyProjectAction(project, { type: "lock" }), action)).toThrow(/locked/i);
    expect(() => applyProjectAction(project, { ...action, items: [] })).toThrow(/no actionable/i);
    const manual = applyProjectAction(next, { type: "add-draft-item", id: "manual", text: "Support sign-in", priority: "high" });
    expect(manual.scope).toMatchObject({ items: [{ text: "Login", flags: ["conflict"] }, { id: "manual", flags: [] }] });
  });
});
