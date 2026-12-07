import { WorkspacePage } from "../../components/workspace-page";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view } = await searchParams;
  return <WorkspacePage key={view} view={view === "list" ? "list" : "pipeline"} reports={view === "reports"} section={view === "templates" || view === "changes" ? view : undefined} />;
}
