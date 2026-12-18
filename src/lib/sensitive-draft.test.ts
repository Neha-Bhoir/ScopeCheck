import { expect, it } from "vitest";
import { partitionSensitiveDraft, redactDraftText } from "./sensitive-draft";

it("redacts actual contact and credential values while preserving ordinary requirements", () => {
  const text = "Add login and a phone number field. Send reports to client@example.test. Call +91 98765 43210. API key: fixture-secret-value";
  const redacted = redactDraftText(text);
  expect(redacted).toBe("Add login and a phone number field. Send reports to [private detail]. Call [private detail]. API key: [private detail]");
  expect(redactDraftText(redacted)).toBe(redacted);
  expect(redactDraftText("Support 24/7 and display 2026-12-18")).toBe("Support 24/7 and display 2026-12-18");
});

it("separates private requirements from the automatically applied draft and removes raw values", () => {
  const normal = { text: "Add login", priority: "high", flags: [] } as const;
  const items = [
    { ...normal, flags: [] },
    { ...normal, text: "Send reports to [private detail]", flags: [] },
    { ...normal, text: "Contact test@example.test", flags: [] },
  ];
  expect(partitionSensitiveDraft(items)).toEqual({
    ordinary: [items[0]],
    review: [
      { ...items[1], text: "Send reports to specified private detail" },
      { ...items[2], text: "Contact specified private detail" },
    ],
  });
});
