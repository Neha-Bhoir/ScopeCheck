import { describe, expect, it } from "vitest";
import { draftChecklist } from "./draftChecklist";

describe("draftChecklist", () => {
  it("turns pasted bullets and plain lines into items in source order", () => {
    const notes = "- Add a sign-in page\r\n  •Export invoices\r\n* Send a receipt\r\nReview the footer";

    expect(draftChecklist(notes)).toEqual([
      { text: "Add a sign-in page", flags: [] },
      { text: "Export invoices", flags: [] },
      { text: "Send a receipt", flags: [] },
      { text: "Review the footer", flags: [] },
    ]);
  });

  it("strips list numbers and preserves numbers inside requirements", () => {
    const notes = "1. Support version 2.1\n2) Add reports\n(3) Import orders\n24/7 support";

    expect(draftChecklist(notes).map(({ text }) => text)).toEqual([
      "Support version 2.1",
      "Add reports",
      "Import orders",
      "24/7 support",
    ]);
  });

  it.each(["", " \r\n\t\n", "-\n1)\n•", "\u200B\u2060\u2028\uFEFF"])("returns no items for blank notes %j", (notes) => {
    expect(draftChecklist(notes)).toEqual([]);
  });

  it("collapses 50 copied duplicates and keeps the next distinct item", () => {
    const lines = Array.from({ length: 50 }, (_, index) => index % 2
      ? "\u200B• Send\u2060 the receipt"
      : `${index + 1}. SEND   THE RECEIPT`);
    lines.push("- Publish the refund policy");

    expect(draftChecklist(lines.join("\u2028"))).toEqual([
      { text: "SEND   THE RECEIPT", flags: [] },
      { text: "Publish the refund policy", flags: [] },
    ]);
  });

  it("strips invisible padding without removing internal word breaks from display text", () => {
    expect(draftChecklist("\u200B- နှိပ်ပါ\u200Bလုပ်ဆောင်ရန်\u2060")).toEqual([
      { text: "နှိပ်ပါ\u200Bလုပ်ဆောင်ရန်", flags: [] },
    ]);
  });

  it("deduplicates by text, ignoring case and extra whitespace", () => {
    const notes = "- Export invoices\n1. EXPORT   INVOICES\n\n• Export invoices\n- Import invoices";

    expect(draftChecklist(notes).map(({ text }) => text)).toEqual([
      "Export invoices",
      "Import invoices",
    ]);
  });

  it("flags uncertainty and open questions while retaining the text", () => {
    const notes = "Maybe add reports\nDelivery date TBD\nWho approves refunds?\nSend reminders as   needed\nAdd a report named Maybe";

    expect(draftChecklist(notes)).toEqual([
      { text: "Maybe add reports", flags: ["vague"] },
      { text: "Delivery date TBD", flags: ["vague"] },
      { text: "Who approves refunds?", flags: ["vague"] },
      { text: "Send reminders as   needed", flags: ["vague"] },
      { text: "Add a report named Maybe", flags: [] },
    ]);
  });

  it("flags both sides of an explicit conflict on the same subject", () => {
    const notes = "Enable reminders\nDisable reminders.\nDisable email reminders\nAllow guest checkout\nDo not allow guest checkout";

    expect(draftChecklist(notes)).toEqual([
      { text: "Enable reminders", flags: ["conflict"] },
      { text: "Disable reminders.", flags: ["conflict"] },
      { text: "Disable email reminders", flags: [] },
      { text: "Allow guest checkout", flags: ["conflict"] },
      { text: "Do not allow guest checkout", flags: ["conflict"] },
    ]);
  });

  it("flags conflicting obligations even when the wording starts with a subject", () => {
    const notes = "Users must sign in\nUsers must not sign in\nAdmins must sign in";

    expect(draftChecklist(notes).map(({ flags }) => flags)).toEqual([
      ["conflict"],
      ["conflict"],
      [],
    ]);
  });

  it("recognizes opposite commands even if the subject contains an obligation", () => {
    const notes = 'Show the "Users must not share PINs" message\nHide the "Users must not share PINs" message';

    expect(draftChecklist(notes).map(({ flags }) => flags)).toEqual([
      ["conflict"],
      ["conflict"],
    ]);
  });

  it("does not treat a question as a conflicting requirement", () => {
    expect(draftChecklist("Enable reminders?\nDisable reminders")).toEqual([
      { text: "Enable reminders?", flags: ["vague"] },
      { text: "Disable reminders", flags: [] },
    ]);
  });
});
