import { redirect } from "next/navigation";
import { getAccount } from "../lib/server/session";
import { Dashboard } from "./dashboard";

export async function WorkspacePage({ projectId, view, reports, extract, section }: { projectId?: string; view?: "list" | "pipeline"; reports?: boolean; extract?: boolean; section?: "templates" | "changes" }) {
  const account = await getAccount();
  if (!account) redirect("/login");
  return <Dashboard key={account.id} account={{ id: account.id, email: account.email, plan: account.plan, demo: account.demo, provider: account.provider }} projectId={projectId} initialView={view} reports={reports} extract={extract} section={section} />;
}
