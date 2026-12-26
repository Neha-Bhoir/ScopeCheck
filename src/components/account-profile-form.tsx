"use client";

import { KeyRound, LockKeyhole, Trash2, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { demoProfile, emptyProfile, validateProfile, type AccountProfile } from "../lib/account-profile";
import {WorkspaceBackup} from "./workspace-backup";
import { clearLocalAccountData, notifyAccountDeleted } from "../lib/account-storage";
import { accountRequest } from "./account-controls";
import { ChangePassword } from "./change-password";
import { InstallCard } from "./app-installer";

export function AccountProfileForm({ accountId, email, profile, demo, planSection }: {
  accountId: string; email: string; profile?: AccountProfile; demo: boolean; planSection?: ReactNode;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const demoDialog = useRef<HTMLDialogElement>(null);
  const [details, setDetails] = useState(demo ? demoProfile : profile ?? emptyProfile);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [password, setPassword] = useState("");

  function update(key: keyof AccountProfile, value: string) {
    if (demo) return;
    setDetails((previous) => ({ ...previous, [key]: value }));
    setStatus("");
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (demo) { demoDialog.current?.showModal(); return; }
    if (busy) return;
    setBusy(true); setError(""); setStatus("");
    try {
      const result = await accountRequest({ action: "profile", profile: validateProfile(details) });
      if (!result.profile) throw Error("Could not save profile. Try again.");
      setDetails(validateProfile(result.profile));
      setStatus("Profile saved.");
      router.refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save profile.");
    } finally { setBusy(false); }
  }

  function closeDelete() {
    if (deleting) return;
    dialog.current?.close();
    setConfirmation(""); setPassword(""); setDeleteError("");
  }

  async function permanentlyDelete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (deleting || demo || confirmation !== "DELETE" || !password) return;
    setDeleting(true); setDeleteError("");
    try {
      await accountRequest({ action: "delete-account", confirmation, password });
      let cleaned = false;
      try {
        cleaned = clearLocalAccountData(window.localStorage, accountId);
        notifyAccountDeleted(window.localStorage, accountId);
      } catch { /* Account is already deleted on the server. */ }
      dialog.current?.close();
      setPassword("");
      router.replace(cleaned ? "/login?deleted=1" : "/login?deleted=1&storage=unavailable");
      router.refresh();
    } catch (error) {
      setPassword("");
      setDeleteError(error instanceof Error ? error.message : "Could not delete account.");
      setDeleting(false);
    }
  }

  return <>
    <section className="pro-card account-profile-card">
      <div className="profile-identity">
        <span className="account-avatar profile-avatar" aria-hidden="true"><UserRound size={27} strokeWidth={1.6} /></span>
        <div><h2>Personal details {demo && <LockKeyhole size={14} className="inline" aria-hidden="true" />}</h2><p className="pro-muted">Update your personal and work information.</p></div>
      </div>
      <form className="pro-form profile-form" data-demo-locked={demo} onSubmit={saveProfile} onClick={(event) => {
        if (demo && (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)) demoDialog.current?.showModal();
      }}>
        <div className="account-name-fields">
          <label>First name<input value={details.firstName} readOnly={demo} onChange={(event) => update("firstName", event.target.value)} autoComplete="given-name" maxLength={60} required /></label>
          <label>Last name<input value={details.lastName} readOnly={demo} onChange={(event) => update("lastName", event.target.value)} autoComplete="family-name" maxLength={60} required /></label>
        </div>
        <label>Email address<input value={email} readOnly type="email" /></label>
        <div className="account-name-fields">
          <label>Job title (optional)<input value={details.jobTitle} readOnly={demo} onChange={(event) => update("jobTitle", event.target.value)} maxLength={80} autoComplete="organization-title" placeholder="Product designer" /></label>
          <label>Company (optional)<input value={details.company} readOnly={demo} onChange={(event) => update("company", event.target.value)} maxLength={100} autoComplete="organization" placeholder="Company or team" /></label>
        </div>
        <label>Contact number (optional)<input type="tel" value={details.phone ?? ""} readOnly={demo} onChange={(event) => update("phone", event.target.value)} maxLength={32} autoComplete="tel" placeholder="+1 202 555 0100" /></label>
        <label>About me (optional)<textarea value={details.about} readOnly={demo} onChange={(event) => update("about", event.target.value)} rows={4} maxLength={500} placeholder="A little about your work…" /><small className="pro-muted">{details.about.length}/500</small></label>
        {status && <p role="status" className="profile-success">{status}</p>}
        {error && <p role="alert" className="pro-error">{error}</p>}
        <div className="pro-actions justify-end"><button type="submit" className="pro-button" disabled={busy}>{demo && <LockKeyhole size={15} />}{busy ? "Saving…" : "Save changes"}</button></div>
      </form>
    </section>
    {planSection}
    {!demo && <WorkspaceBackup account={accountId}/>}
    <InstallCard />
    {demo ? <section className="pro-card account-security-card"><div className="account-settings-row"><div><h2>Password</h2><p className="pro-muted">Manage your sign-in credentials.</p></div><div className="demo-security-actions"><button type="button" className="pro-button secondary" onClick={() => demoDialog.current?.showModal()}><KeyRound size={16} /> Change password <LockKeyhole size={14} /></button><button type="button" className="pro-control demo-forgot" onClick={() => demoDialog.current?.showModal()}>Forgot password?</button></div></div></section> : <ChangePassword />}
    <section className="pro-card account-danger-card">
      <div className="account-settings-row"><div><h2>Delete account</h2><p className="pro-muted">Permanently delete your account and cloud projects. Export any work first.</p></div>
      <button type="button" className="pro-button pro-delete-confirm" onClick={() => { if (demo) { demoDialog.current?.showModal(); return; } setDeleteError(""); setConfirmation(""); setPassword(""); dialog.current?.showModal(); }}><Trash2 size={16} aria-hidden="true" /> Delete account {demo && <LockKeyhole size={14} />}</button></div>
      {!demo && <dialog ref={dialog} className="pro-dialog" aria-labelledby="delete-account-title" onCancel={(event) => { event.preventDefault(); closeDelete(); }}>
        <form className="pro-form" onSubmit={permanentlyDelete}>
          <h2 id="delete-account-title">Permanently delete your account?</h2>
          <p>This cannot be undone. Other devices, downloaded files and backups are managed separately.</p>
          <label>Current password<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required maxLength={128} /></label>
          <label>Type DELETE to confirm<input value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="off" required /></label>
          {deleteError && <p role="alert" className="pro-error">{deleteError}</p>}
          <div className="pro-actions justify-end"><button type="button" className="pro-button secondary" disabled={deleting} onClick={closeDelete}>Cancel</button><button type="submit" className="pro-button pro-delete-confirm" disabled={deleting || confirmation !== "DELETE" || !password}>{deleting ? "Deleting…" : "Delete account permanently"}</button></div>
        </form>
      </dialog>}
    </section>
    {demo && <dialog ref={demoDialog} className="pro-dialog demo-readonly-dialog" aria-label="Demo account is locked"><div className="demo-readonly-message"><LockKeyhole size={19} aria-hidden="true" /><p>Demo account. These details can’t be changed.</p></div><button type="button" className="pro-button secondary" onClick={() => demoDialog.current?.close()}>Got it</button></dialog>}
  </>;
}
