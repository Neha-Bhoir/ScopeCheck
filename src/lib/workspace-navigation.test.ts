import { expect, it } from "vitest";
import { workspaceView } from "./workspace-navigation";

it("selects dashboard sections from the URL without changing the workspace account", () => {
  expect(workspaceView("/dashboard", undefined, "list")).toMatchObject({ initialView: "list", reports: false });
  expect(workspaceView("/dashboard", undefined, "templates")).toMatchObject({ section: "templates" });
  expect(workspaceView("/dashboard", undefined, "changes")).toMatchObject({ section: "changes" });
  expect(workspaceView("/dashboard", undefined, "reports")).toMatchObject({ reports: true });
});

it("keeps project and settings routes independent of unrelated dashboard query parameters", () => {
  expect(workspaceView("/projects/abc", "abc", "reports")).toMatchObject({ projectId: "abc", reports: false, section: undefined });
  expect(workspaceView("/settings", undefined, "templates")).toMatchObject({ settings: true, section: undefined });
  expect(workspaceView("/profile", undefined, "reports")).toMatchObject({ settings: true, reports: false });
});
