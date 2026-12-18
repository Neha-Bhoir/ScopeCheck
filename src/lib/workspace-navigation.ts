export function workspaceView(pathname: string, projectId: string | undefined, view: string | null): {
  settings: boolean;
  projectId: string | undefined;
  initialView: "list" | "pipeline";
  section: "templates" | "changes" | undefined;
  reports: boolean;
} {
  const settings = pathname === "/settings" || pathname === "/profile";
  const selectedId = pathname.startsWith("/projects/") ? projectId : undefined;
  const dashboardView = pathname === "/dashboard" ? view : null;
  return {
    settings,
    projectId: selectedId,
    initialView: dashboardView === "list" ? "list" : "pipeline",
    section: dashboardView === "templates" || dashboardView === "changes" ? dashboardView : undefined,
    reports: dashboardView === "reports",
  };
}
