import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import Home from "./page";

test("the starter page renders the app name as a heading", () => {
  const html = renderToStaticMarkup(createElement(Home));

  expect(html).toMatch(/<h1\b[^>]*>ScopeCheck<\/h1>/);
});
