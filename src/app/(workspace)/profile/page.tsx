import { redirect } from "next/navigation";
import { AccountProfileForm } from "../../../components/account-profile-form";
import { getAccount } from "../../../lib/server/session";

export default async function ProfilePage() {
  const account = await getAccount();
  if (!account) redirect("/login");
  return <section className="settings-shell account-profile-page">
    <h1>My profile</h1>
    <p className="pro-muted">Manage your personal information and account privacy.</p>
    <AccountProfileForm accountId={account.id} email={account.email} profile={account.profile} demo={account.demo} />
  </section>;
}
