import { describe, expect, it } from "vitest";
import { readDraftSuggestions } from "./ai-draft";
import { applyProjectAction, createProject } from "./projects";

describe("AI draft suggestions", () => {
  it("validates grouped details, optional work, Hindi text and flags, and merges equivalent rows", () => {
    const items = [
      { text: "Homepage with a modern design", priority: "must-have", flags: ["vague"] },
      { text: "Contact form with name and email", priority: "must-have", flags: [] },
      { text: "Login", priority: "must-have", flags: [] },
      { text: "Dark mode", priority: "nice-to-have", flags: [] },
      { text: " contact  form with name and email. ", priority: "must-have", flags: [] },
      { text: "लॉगिन अनिवार्य रखें", priority: "must-have", flags: ["conflict"] },
      { text: "लॉगिन अनिवार्य न रखें", priority: "must-have", flags: ["conflict"] },
    ];
    expect(readDraftSuggestions({ items })).toEqual(items.filter((_, index) => index !== 4));
  });

  it.each([null, { items: [{}] }, { items: [{ text: " ", priority: "must-have", flags: [] }] },
    { items: [{ text: "x".repeat(301), priority: "must-have", flags: [] }] },
    { items: [{ text: "Login", priority: "urgent", flags: [] }] },
    { items: [{ text: "Login", priority: "must-have", flags: ["unknown"] }] },
    { items: [{ text: "Login", priority: "must-have", flags: [], id: "model-generated-id" }] },
  ])("rejects invalid provider output", (value) => expect(readDraftSuggestions(value)).toBeNull());

  it("preserves original notes and rejects results for newer notes, newer drafts, or a locked baseline", () => {
    const project = createProject("Portal", "Hi Priya, we need login\n");
    if (project.scope.phase !== "draft") throw new Error("Expected draft");
    const action = {
      type: "apply-ai-draft" as const,
      notes: project.notes,
      expectedItems: project.scope.items,
      items: [{ text: "Login", priority: "nice-to-have" as const, flags: ["conflict" as const] }],
    };
    const next = applyProjectAction(project, action);
    expect(next.notes).toBe(project.notes);
    expect(next.scope).toMatchObject({ items: [{ ...action.items[0], id: expect.any(String) }] });
    expect(() => applyProjectAction({ ...project, notes: "New notes" }, action)).toThrow(/changed/i);
    expect(() => applyProjectAction(next, action)).toThrow(/changed/i);
    expect(() => applyProjectAction(applyProjectAction(project, { type: "lock" }), action)).toThrow(/locked/i);
    expect(() => applyProjectAction(project, { ...action, items: [] })).toThrow(/no actionable/i);
    const manual = applyProjectAction(next, { type: "add-draft-item", id: "manual", text: "Support sign-in", priority: "must-have" });
    expect(manual.scope).toMatchObject({ items: [{ text: "Login", flags: ["conflict"] }, { id: "manual", flags: [] }] });
  });
});
