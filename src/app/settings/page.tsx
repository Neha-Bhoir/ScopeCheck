import { proPrice } from "../../lib/access";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SettingsForm, SignOut, UpgradeButton } from "../../components/account-controls";
import { aiDraftEnabled, geminiConfig } from "../../lib/server/gemini-draft";
import { getAccount } from "../../lib/server/session";

export default async function Settings({ searchParams }: { searchParams: Promise<{ upgrade?: string }> }) {
  const account = await getAccount();
  if (!account) redirect("/login");
  const showUpgrade = (await searchParams).upgrade === "1";
  return <main className="pro settings-shell">
    <Link className="pro-muted" href="/dashboard">← Workspace</Link><h1>Settings</h1>
    <section className="pro-card"><h2>Account</h2><p>{account.email}</p><p className="pro-muted">{account.plan === "pro" ? `Pro plan · ${proPrice}` : `Free plan · Up to 3 projects · Pro ${proPrice}`}</p>
      {account.plan === "free" && <UpgradeButton initiallyOpen={showUpgrade} />}<SignOut />
    </section>
    <section className="pro-card"><h2>AI provider</h2><SettingsForm demo={account.demo} provider={account.provider} configured={account.demo ? aiDraftEnabled() && Boolean(geminiConfig()) : Boolean(account.encryptedKey)} /></section>
  </main>;
}
