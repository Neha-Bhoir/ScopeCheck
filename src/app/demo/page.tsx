import { Dashboard } from "../../components/dashboard";

export default async function LocalDemo({ searchParams }: { searchParams: Promise<{ view?: string; project?: string }> }) {
  const { view, project } = await searchParams;
  const settingsContent = <section className="settings-shell">
    <h1>Demo settings</h1>
    <section className="pro-card"><h2>Browser demo</h2><p>The demo uses the local parser. Hosted AI and PDF extraction require a configured account service.</p></section>
  </section>;
  return <Dashboard localDemo account={{ id: "browser-demo-v1", email: "Browser demo", plan: "pro", demo: true }} projectId={project} initialView={view === "list" ? "list" : "pipeline"} reports={view === "reports"} section={view === "templates" || view === "changes" ? view : undefined} settings={view === "settings"} settingsContent={settingsContent} />;
}
