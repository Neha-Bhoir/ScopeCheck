import { describe, expect, it } from "vitest";
import { draftChecklist } from "./draftChecklist";

describe("draftChecklist", () => {
  it("turns a client paragraph into sentence, semicolon, and list items", () => {
    const notes = "Hi, please we need a home page, contact form, and login. Also add reports; can you enable alerts? Thanks!";
    expect(draftChecklist(notes).map(({ text }) => text)).toEqual([
      "Home page", "Contact form", "Login", "Reports", "Enable alerts?",
    ]);
  });

  it("extracts separate short items from copied WhatsApp requests without an Oxford comma", () => {
    expect(draftChecklist("[17:20, 03/12/2026] Priya: Hi, we want a homepage, contact form and login").map(({ text }) => text)).toEqual([
      "Homepage", "Contact form", "Login",
    ]);
  });

  it("splits plain requests joined by and while preserving fields and grouped details", () => {
    expect(draftChecklist("We need a homepage and a login. Add a contact form with name and email. Add reports and send a weekly email.")
      .map(({ text }) => text)).toEqual(["Homepage", "Login", "Add a contact form with name and email.", "Add reports", "Send a weekly email"]);
  });

  it("guesses priority per item and flags subjective wording", () => {
    const result = draftChecklist("We need a fast, modern homepage; add an attractive gallery if possible. Also add a user-friendly dashboard later; optional: clean up navigation; sync reports no later than Friday.");
    expect(result).toEqual([
      { text: "A fast, modern homepage", priority: "high", flags: ["vague"] },
      { text: "Add an attractive gallery if possible.", priority: "medium", flags: ["vague"] },
      { text: "A user-friendly dashboard later", priority: "medium", flags: ["vague"] },
      { text: "Optional: clean up navigation", priority: "medium", flags: ["vague"] },
      { text: "Sync reports no later than Friday.", priority: "high", flags: [] },
    ]);
  });

  it("keeps commas inside quotes, numbers, and optional qualifiers with their item", () => {
    const notes = 'Show "Name, email" in version 2.1. Handle 1,000 entries; add reminders, if possible.';
    expect(draftChecklist(notes).map(({ text, priority }) => [text, priority])).toEqual([
      ['Show "Name, email" in version 2.1.', "high"],
      ["Handle 1,000 entries", "high"],
      ["Add reminders, if possible.", "medium"],
    ]);
  });

  it("reserves Urgent for explicitly urgent work", () => {
    const items = draftChecklist("Fix login ASAP; Add billing; Refresh photos if possible; Update the footer (not urgent)");
    expect(items.map((item) => item.priority)).toEqual(["urgent", "high", "medium", "high"]);
  });

  it("keeps a leading optional qualifier on the request and skips punctuation-only text", () => {
    expect(draftChecklist("Please, if possible, add text reminders. ???")).toEqual([
      { text: "If possible, add text reminders.", priority: "medium", flags: ["vague"] },
    ]);
  });
  it("turns pasted bullets and plain lines into items in source order", () => {
    const notes = "- Add a sign-in page\r\n  •Export invoices\r\n* Send a receipt\r\nReview the footer";

    expect(draftChecklist(notes)).toEqual([
      { text: "Add a sign-in page", priority: "high", flags: [] },
      { text: "Export invoices", priority: "high", flags: [] },
      { text: "Send a receipt", priority: "high", flags: [] },
      { text: "Review the footer", priority: "high", flags: [] },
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
      { text: "SEND   THE RECEIPT", priority: "high", flags: [] },
      { text: "Publish the refund policy", priority: "high", flags: [] },
    ]);
  });

  it("strips invisible padding without removing internal word breaks from display text", () => {
    expect(draftChecklist("\u200B- နှိပ်ပါ\u200Bလုပ်ဆောင်ရန်\u2060")).toEqual([
      { text: "နှိပ်ပါ\u200Bလုပ်ဆောင်ရန်", priority: "high", flags: [] },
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
      { text: "Maybe add reports", priority: "high", flags: ["vague"] },
      { text: "Delivery date TBD", priority: "high", flags: ["vague"] },
      { text: "Who approves refunds?", priority: "high", flags: ["vague"] },
      { text: "Send reminders as   needed", priority: "high", flags: ["vague"] },
      { text: "Add a report named Maybe", priority: "high", flags: [] },
    ]);
  });

  it("flags both sides of an explicit conflict on the same subject", () => {
    const notes = "Enable reminders\nDisable reminders.\nDisable email reminders\nAllow guest checkout\nDo not allow guest checkout";

    expect(draftChecklist(notes)).toEqual([
      { text: "Enable reminders", priority: "high", flags: ["conflict"] },
      { text: "Disable reminders.", priority: "high", flags: ["conflict"] },
      { text: "Disable email reminders", priority: "high", flags: [] },
      { text: "Allow guest checkout", priority: "high", flags: ["conflict"] },
      { text: "Do not allow guest checkout", priority: "high", flags: ["conflict"] },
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
      { text: "Enable reminders?", priority: "high", flags: ["vague"] },
      { text: "Disable reminders", priority: "high", flags: [] },
    ]);
  });
});
