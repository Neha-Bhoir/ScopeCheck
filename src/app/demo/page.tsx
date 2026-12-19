import { Dashboard } from "../../components/dashboard";
import { AccountProfileForm } from "../../components/account-profile-form";
import { demoProfile } from "../../lib/account-profile";

export default async function LocalDemo({ searchParams }: { searchParams: Promise<{ view?: string; project?: string }> }) {
  const { view, project } = await searchParams;
  const account = { id: "browser-demo-v1", email: "demo@scopecheck.app", plan: "pro" as const, demo: true, profile: demoProfile };
  const settingsContent = <section className="settings-shell account-settings-page">
    <header className="account-settings-heading"><h1>Account settings</h1><p className="pro-muted">Manage your profile, password and account.</p></header>
    <AccountProfileForm accountId={account.id} email={account.email} demo profile={demoProfile} planSection={<section className="pro-card account-plan-settings"><div><h2>Subscription</h2><p className="pro-muted">Pro plan · Demo access</p></div></section>} />
    <section className="pro-card"><h2>Browser demo</h2><p>The demo uses the local parser. Hosted AI and PDF extraction require a configured account service.</p></section>
  </section>;
  return <Dashboard localDemo account={account} projectId={project} initialView={view === "list" ? "list" : "pipeline"} reports={view === "reports"} section={view === "templates" || view === "changes" ? view : undefined} settings={view === "settings"} settingsContent={settingsContent} />;
}
