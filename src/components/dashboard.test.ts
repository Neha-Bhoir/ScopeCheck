import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { Dashboard, PlanCard } from "./dashboard";
import { UpgradeButton } from "./account-controls";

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

it("shows Pro benefits without a personal project counter in the demo", () => {
  const html = renderToStaticMarkup(createElement(PlanCard, { account: { ...account, plan: "pro", demo: true }, count: 4 }));
  expect(html).toContain('data-plan="pro"');
  expect(html).toContain("lucide-gem");
  expect(html).toContain("Unlimited projects");
  expect(html).not.toContain("workspace-plan-usage");
  expect(html).toContain("All Pro features");
  expect(html).not.toContain("Upgrade to Pro");
  expect(renderToStaticMarkup(createElement(PlanCard, { account: { ...account, plan: "pro" }, count: 4 }))).toContain("Active");
  expect(renderToStaticMarkup(createElement(PlanCard, { account, count: 1 }))).toContain("lucide-layers");
});

it("shows the premium price and benefits with a subtle inline demo action", () => {
  const html = renderToStaticMarkup(createElement(UpgradeButton, {}));
  expect(html).toContain("₹99");
  expect(html).toContain("upgrade-emblem");
  expect(html).toContain("AI-powered checklists");
  expect(html).toContain('aria-label="Close upgrade dialog"');
  expect(html).toContain('class="landing-text-link" type="button">Try the Pro demo for free');
  expect(html).toContain("Start 7-day free trial");
  const exhausted = renderToStaticMarkup(createElement(UpgradeButton, { exhausted: true }));
  expect(exhausted).toContain("You’ve used all five included AI generations");
});

it("provides app-style mobile navigation and highlights Projects for the list view", () => {
  const html = renderToStaticMarkup(createElement(Dashboard, { account, initialView: "list" }));
  const mobile = html.slice(html.indexOf('aria-label="Mobile navigation"'));
  expect(mobile).toMatch(/<a[^>]*(?:href="\/dashboard"[^>]*aria-current="page"|aria-current="page"[^>]*href="\/dashboard")/);
  expect(mobile).toContain('href="/dashboard?view=templates"');
  expect(mobile).toContain('href="/dashboard?view=changes"');
  expect(mobile).toContain('href="/dashboard?view=reports"');
  expect(mobile).toContain('href="/settings"');
});
