import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import Home from "./page";
import Contact from "./contact/page";
import Terms from "./terms/page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

test("the only landing demo action belongs to navigation", () => {
  const html = renderToStaticMarkup(createElement(Home));
  expect(html).not.toContain('class="sc-mark"');
  expect(html).toContain('class="sc-orbits"');
  expect(html).toContain('data-home-motion="true"');
  expect(html.match(/Try free demo account/g)).toHaveLength(1);
  expect(html.split("</header>")[0]).toContain("Try free demo account");
  for (const path of ["/login", "/signup", "/contact", "/terms", "/privacy", "https://github.com/Neha-Bhoir/ScopeCheck"])
    expect(html).toContain('href="' + path + '"');
  for (const text of ["Free", "₹99", "Draft", "Lock", "Change", "Delivery", "Four projects. One view.", "Extra hours", "Added · Missed", "Frequently asked questions", "Where are my projects saved?"]) expect(html).toContain(text);
  expect(html).not.toContain("Preview sign-off");
  expect(html.match(/data-story=/g)).toHaveLength(3);
});

test("contact and terms expose support and privacy links", () => {
  expect(renderToStaticMarkup(createElement(Contact))).toContain("mailto:nbhoir565@gmail.com");
  expect(renderToStaticMarkup(createElement(Terms))).toContain('href="/privacy"');
});

test("FAQ buttons point to their own initially collapsed answers", () => {
  const html = renderToStaticMarkup(createElement(Home));
  const panels = [...html.matchAll(/aria-expanded="false" aria-controls="(faq-answer-\d+)"/g)];
  expect(new Set(panels.map(match => match[1])).size).toBe(5);
  for (const [, id] of panels) {
    expect(html).toContain('id="' + id + '" class="sc-answer" inert=""');
  }
});

test("landing examples show the client checklist and a fine-grained impact control", () => {
  const html = renderToStaticMarkup(createElement(Home));
  expect(html).toContain("Client brief");
  expect(html).toContain("Draft checklist");
  expect(html).toContain('step="0.25"');
  expect(html).toContain("4,000");
  expect(html).toContain("0.5 days");
});

test("both plans include all five features before motion starts", () => {
  const html = renderToStaticMarkup(createElement(Home));
  const plans = html.split('id="pricing"')[1].split("</section>")[0];
  expect(plans.match(/<article/g)).toHaveLength(2);
  expect(plans.match(/<li /g)).toHaveLength(10);
  expect(plans).toContain("Start 7-day free trial");
  expect(plans).toContain("5 AI drafts per account");
});

test("hero clarifies audience, retains 3D animation, and renders dedicated UI screenshot section", () => {
  const html = renderToStaticMarkup(createElement(Home));
  const hero = html.split('class="sc-hero"')[1].split("</section>")[0];
  expect(hero).toContain("agencies, freelancers, and product teams");
  expect(hero).toContain('data-home-motion="true"');
  expect(hero).not.toContain("scopecheck-demo-preview.jpg");
  const preview = html.split('id="preview"')[1].split("</section>")[0];
  expect(preview).toContain("scopecheck-demo-preview.jpg");
  expect(preview).not.toContain("toast");
});
