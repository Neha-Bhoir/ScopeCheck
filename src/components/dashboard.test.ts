import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { PlanCard } from "./dashboard";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

const account = { id: "fixture", email: "test@example.test", plan: "free", demo: false } as const;

it("shows an unknown count during initial hydration instead of a false zero", () => {
  const html = renderToStaticMarkup(createElement(PlanCard, { account, count: null }));
  expect(html).toContain("Loading usage");
  expect(html).toContain("–");
  expect(html).not.toContain("3 slots available");
});

it("shows precise project usage and remaining slots", () => {
  const html = renderToStaticMarkup(createElement(PlanCard, { account, count: 1 }));
  expect(html).toContain("2 slots available");
  expect(html.match(/data-used="true"/g)).toHaveLength(1);
  expect(renderToStaticMarkup(createElement(PlanCard, { account, count: 3 }))).toContain("Project limit reached");
});

it("gives the Pro demo an unlimited usage card and distinct icon", () => {
  const html = renderToStaticMarkup(createElement(PlanCard, { account: { ...account, plan: "pro", demo: true }, count: 4 }));
  expect(html).toContain('data-plan="pro"');
  expect(html).toContain("lucide-gem");
  expect(html).toContain("Unlimited projects");
  expect(html).toContain("All Pro features");
  expect(html).not.toContain("Upgrade to Pro");
  expect(renderToStaticMarkup(createElement(PlanCard, { account: { ...account, plan: "pro" }, count: 4 }))).toContain("Active");
  expect(renderToStaticMarkup(createElement(PlanCard, { account, count: 1 }))).toContain("lucide-layers");
});
