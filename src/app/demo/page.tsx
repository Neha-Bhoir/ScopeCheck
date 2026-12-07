import Link from "next/link";
import { Dashboard } from "../../components/dashboard";

export default async function LocalDemo({ searchParams }: { searchParams: Promise<{ view?: string; project?: string }> }) {
  const { view, project } = await searchParams;
  if (view === "settings") return <main className="pro settings-shell">
    <Link className="pro-muted" href="/demo">← Demo workspace</Link><h1>Demo settings</h1>
    <section className="pro-card"><h2>Browser demo</h2><p>The demo uses the local parser. Hosted AI and PDF extraction require a configured account service.</p></section>
  </main>;
  return <Dashboard key={view} localDemo account={{ id: "browser-demo-v1", email: "Browser demo", plan: "pro", demo: true }} projectId={project} initialView={view === "list" ? "list" : "pipeline"} reports={view === "reports"} section={view === "templates" || view === "changes" ? view : undefined} />;
}
