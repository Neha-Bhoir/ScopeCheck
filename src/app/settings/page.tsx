import { proPrice } from "../../lib/access";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOut, UpgradeButton } from "../../components/account-controls";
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
  </main>;
}
