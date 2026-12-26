import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { InstallCard } from "./app-installer";

it("keeps a single enabled install button while waiting for the browser prompt", () => {
  const html = renderToStaticMarkup(createElement(InstallCard));
  expect(html).toContain("Install ScopeCheck");
  expect(html).toContain("Install app");
  expect(html.match(/<button/g)).toHaveLength(1);
  expect(html).not.toContain("disabled");
  expect(html).not.toMatch(/How to install|Preview app launch|Restart app|Update app|<a /);
});
