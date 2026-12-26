import { runInNewContext } from "node:vm";
import { expect, it, vi } from "vitest";
import { appBootstrap } from "./app-bootstrap";

function open(pathname: string, standalone = true, type = "navigate", search = "") {
  const replace = vi.fn();
  const addEventListener = vi.fn();
  const window: { scopeCheckPrompt?: Event } = {};
  runInNewContext(appBootstrap, {
    window, navigator: {}, addEventListener, matchMedia: () => ({ matches: standalone }),
    location: { pathname, search, hash: "", replace, origin: "https://example.org" },
    document: { referrer: "" }, performance: { getEntriesByType: () => [{ type }] },
  });
  return { replace, window, addEventListener };
}

it("routes old app starts through the animation without intercepting links or reloads", () => {
  for (const path of ["/dashboard", "/login", "/"]) expect(open(path).replace).toHaveBeenCalledWith("/launch");
  for (const path of ["/launch", "/projects/123", "/settings"]) expect(open(path).replace).not.toHaveBeenCalled();
  expect(open("/login", true, "navigate", "?reset=1").replace).not.toHaveBeenCalled();
  expect(open("/", false).replace).not.toHaveBeenCalled();
  expect(open("/dashboard", true, "reload").replace).not.toHaveBeenCalled();
});

it("keeps an early browser install prompt until React takes over", () => {
  const page = open("/", false);
  const event = { preventDefault: vi.fn() };
  const listener = page.addEventListener.mock.calls.find(([name]) => name === "beforeinstallprompt")![1];
  listener(event);
  expect(event.preventDefault).toHaveBeenCalled();
  expect(page.window.scopeCheckPrompt).toBe(event);
});
