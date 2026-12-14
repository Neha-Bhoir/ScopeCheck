import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { Templates } from "./advanced-workspace";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));

it("offers only upgrade dialogs for built-in and custom templates on Free", () => {
  const render = (pro: boolean) => renderToStaticMarkup(createElement(Templates, {
    pro, error: "", custom: [{ id: "custom", name: "Handoff", description: "", rows: [{ text: "Send files" }] }],
    onCreate: vi.fn(), onSave: vi.fn(), onUseCustom: vi.fn(),
  }));
  const free = render(false);
  expect(free.match(/template-trigger/g)).toHaveLength(5);
  expect(free).toContain("Upgrade to Pro");
  expect(free).toContain("₹99");
  expect(free).not.toContain("Save template");
  const demo = render(true);
  expect(demo).toContain("Save template");
  expect(demo).toContain("Use Handoff template");
  expect(demo).not.toContain("template-trigger");
});
