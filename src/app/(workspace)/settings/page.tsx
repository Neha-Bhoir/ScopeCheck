import { proPrice } from "../../../lib/access";
import { redirect } from "next/navigation";
import { LockKeyhole } from "lucide-react";
import { UpgradeButton } from "../../../components/account-controls";
import { AccountProfileForm } from "../../../components/account-profile-form";
import { getAccount } from "../../../lib/server/session";
import { aiDraftEnabled, geminiConfig } from "../../../lib/server/gemini-draft";

export default async function Settings({ searchParams }: { searchParams: Promise<{ upgrade?: string }> }) {
  const account = await getAccount();
  if (!account) redirect("/login");
  const showUpgrade = (await searchParams).upgrade === "1";
  const demoAiActive = account.demo && aiDraftEnabled() && Boolean(geminiConfig());
  return <section className="settings-shell account-settings-page">
    <header className="account-settings-heading"><h1>Account settings</h1><p className="pro-muted">Manage your profile, password and account.</p></header>
    <AccountProfileForm accountId={account.id} email={account.email} profile={account.profile} demo={account.demo} planSection={<section className="pro-card account-plan-settings"><div><h2>Subscription</h2><p className="pro-muted">{account.demo ? "Pro plan · Demo access" : account.status?.kind === "pending" ? "Payment pending · Free access" : account.status?.kind === "trial" ? "Pro trial · Ends " + new Date(account.status.end).toISOString().slice(0,10) + " UTC" : account.plan === "pro" ? `Pro plan · ${proPrice}/month` : "Free plan · Up to 3 projects"}</p></div>
      {account.plan === "free" && <UpgradeButton initiallyOpen={showUpgrade} />}
    </section>} />
    {account.demo && <section className="pro-card" aria-labelledby="managed-demo-key">
      <h2 id="managed-demo-key" className="flex items-center gap-2"><LockKeyhole size={18} aria-hidden="true" /> Managed demo key</h2>
      <p className="pro-muted">{demoAiActive ? "Active & Protected on Server" : "Hosted AI is unavailable in this environment."}</p>
    </section>}
  </section>;
}
