import { WorkspacePage } from "../../../components/workspace-page";

export default async function ProjectPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ extract?: string }> }) {
  const [{ id }, { extract }] = await Promise.all([params, searchParams]);
  return <WorkspacePage projectId={id} extract={extract === "1"} />;
}
