import { redirect } from "next/navigation";
import { getAccount } from "../../../lib/server/session";
import { SettingsPanel } from "../../../components/settings-panel";

export default async function Settings({ searchParams }: { searchParams: Promise<{ upgrade?: string }> }) {
  const account = await getAccount();
  if (!account) redirect("/login");
  const showUpgrade = (await searchParams).upgrade === "1";
  return <SettingsPanel account={account} showUpgrade={showUpgrade} />;
}
