export default function SettingsLoading() {
  return <section className="settings-shell account-settings-page" aria-busy="true" aria-label="Loading settings">
    <header className="account-settings-heading">
      <h1>Account settings</h1>
      <p className="pro-muted">Manage your profile, password and account.</p>
    </header>
    <div className="pro-card space-y-5 motion-safe:animate-pulse" aria-hidden="true">
      <div className="h-12 w-12 rounded-full bg-white/10" />
      <div className="grid gap-4 sm:grid-cols-2">
        {[1, 2, 3, 4].map(id => <div key={id} className="h-12 rounded-lg bg-white/5" />)}
      </div>
    </div>
  </section>;
}
