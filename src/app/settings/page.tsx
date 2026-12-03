import Link from "next/link";
import { redirect } from "next/navigation";
import { SettingsForm, SignOut, UpgradeButton } from "../../components/account-controls";
import { aiDraftEnabled, geminiConfig } from "../../lib/server/gemini-draft";
import { getAccount } from "../../lib/server/session";

export default async function Settings() {
  const account = await getAccount();
  if (!account) redirect("/login");
  return <main className="pro settings-shell">
    <Link className="pro-muted" href="/dashboard">← Workspace</Link><h1>Settings</h1>
    <section className="pro-card"><h2>Account</h2><p>{account.email}</p><p className="pro-muted">{account.plan === "pro" ? "Pro plan" : "Free plan"}</p>
      {account.plan === "free" && <UpgradeButton />}<SignOut />
    </section>
    <section className="pro-card"><h2>AI provider</h2><SettingsForm demo={account.demo} provider={account.provider} configured={account.demo ? aiDraftEnabled() && Boolean(geminiConfig()) : Boolean(account.encryptedKey)} /></section>
  </main>;
}
