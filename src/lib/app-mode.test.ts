import { afterEach, expect, it, vi } from "vitest";
import { accountHeaders } from "./app-mode";

afterEach(() => vi.unstubAllGlobals());
it("requests app persistence only in standalone mode, including iOS", () => {
  vi.stubGlobal("window", { matchMedia: () => ({ matches:false }) });
  vi.stubGlobal("navigator", {});
  expect(accountHeaders()["x-scopecheck-app"]).toBeUndefined();
  vi.stubGlobal("navigator", { standalone:true });
  expect(accountHeaders()["x-scopecheck-app"]).toBe("standalone");
  vi.stubGlobal("navigator", {});
  vi.stubGlobal("window", { matchMedia: () => ({ matches:true }) });
  expect(accountHeaders()["x-scopecheck-app"]).toBe("standalone");
});
