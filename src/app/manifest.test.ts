import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it, vi } from "vitest";
import manifest from "./manifest";

it("opens the app launch screen and keeps the installed identity and icon sizes", () => {
  expect(manifest()).toMatchObject({ id: "/", display: "standalone", start_url: "/launch", scope: "/" });
  for (const icon of manifest().icons!) {
    const png = readFileSync("public" + icon.src);
    expect(icon.sizes).toBe([png.readUInt32BE(16), png.readUInt32BE(20)].join("x"));
  }
});

it("falls back only for offline page visits and never intercepts API requests", async () => {
  const handlers: Record<string, (event: unknown) => void> = {};
  const match = vi.fn().mockResolvedValue("offline");
  runInNewContext(readFileSync("public/sw.js", "utf8"), {
    self: { location: { origin: "https://example.org" }, addEventListener: (name: string, fn: typeof handlers[string]) => handlers[name] = fn },
    URL, caches: { match }, fetch: vi.fn().mockResolvedValueOnce("online").mockRejectedValue(new Error()),
  });
  const respondWith = vi.fn();
  function visit(path: string, method = "GET", mode = "navigate") {
    handlers.fetch({ request: { url: "https://example.org" + path, method, mode }, respondWith });
  }
  visit("/api/account");
  visit("/api/ai/parse", "POST");
  visit("/dashboard", "GET", "cors");
  expect(respondWith).not.toHaveBeenCalled();
  visit("/dashboard");
  visit("/settings");
  await expect(respondWith.mock.calls[0][0]).resolves.toBe("online");
  await expect(respondWith.mock.calls[1][0]).resolves.toBe("offline");
  expect(match).toHaveBeenCalledTimes(1);
});
