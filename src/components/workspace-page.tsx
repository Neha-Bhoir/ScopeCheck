import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getAccount } from "../lib/server/session";
import { WorkspaceRouter } from "./dashboard";

export async function WorkspacePage({ children }: { children: ReactNode }) {
  const account = await getAccount();
  if (!account) redirect("/login");
  return <WorkspaceRouter key={account.id} account={{ id: account.id, email: account.email, plan: account.plan, demo: account.demo }}>{children}</WorkspaceRouter>;
}
