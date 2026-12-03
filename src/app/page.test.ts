import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import Home from "./page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

test("the landing page explains the scope workflow and includes both plans", () => {
  const html = renderToStaticMarkup(createElement(Home));

  expect(html).toContain("Keep project scope clear from kickoff to sign-off");
  expect(html).toContain("Free and Pro");
  expect(html).toContain("Try demo account");
});
