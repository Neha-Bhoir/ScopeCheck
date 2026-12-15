import { proPrice } from "../../lib/access";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LockKeyhole } from "lucide-react";
import { SignOut, UpgradeButton } from "../../components/account-controls";
import { getAccount } from "../../lib/server/session";
import { aiDraftEnabled, geminiConfig } from "../../lib/server/gemini-draft";

export default async function Settings({ searchParams }: { searchParams: Promise<{ upgrade?: string }> }) {
  const account = await getAccount();
  if (!account) redirect("/login");
  const showUpgrade = (await searchParams).upgrade === "1";
  const demoAiActive = account.demo && aiDraftEnabled() && Boolean(geminiConfig());
  return <main className="pro settings-shell">
    <Link className="pro-muted" href="/dashboard">← Workspace</Link><h1>Settings</h1>
    <section className="pro-card"><h2>Account</h2><p>{account.email}</p><p className="pro-muted">{account.plan === "pro" ? `Pro plan · ${proPrice}` : `Free plan · Up to 3 projects · Pro ${proPrice}`}</p>
      {account.plan === "free" && <UpgradeButton initiallyOpen={showUpgrade} />}<SignOut />
    </section>
    {account.demo && <section className="pro-card" aria-labelledby="managed-demo-key">
      <h2 id="managed-demo-key" className="flex items-center gap-2"><LockKeyhole size={18} aria-hidden="true" /> Managed demo key</h2>
      <p className="pro-muted">{demoAiActive ? "Active & Protected on Server" : "Hosted AI is unavailable in this environment."}</p>
    </section>}
  </main>;
}
