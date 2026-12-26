import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getAccount } from "../lib/server/session";
import { WorkspaceRouter } from "./dashboard";
import { planEvents } from "../lib/server/admin-store";
import { SettingsPanel } from "./settings-panel";

export async function WorkspacePage({ children }: { children: ReactNode }) {
  const account = await getAccount();
  if (!account) redirect("/login");
  const events = account.demo || !process.env.DATABASE_URL ? [] : await planEvents(account.id).catch(() => []);
  const profile = account.profile ? { firstName: account.profile.firstName, lastName: account.profile.lastName } : undefined;
  return <WorkspaceRouter key={account.id} mobileSettings={<SettingsPanel account={account} />}
    account={{ events, id: account.id, email: account.email, plan: account.plan, status: account.status, demo: account.demo, profile }}>{children}</WorkspaceRouter>;
}
