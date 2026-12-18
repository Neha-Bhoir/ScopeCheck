"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { accountDisplayName, accountInitials, emptyProfile, validateProfile, type AccountProfile } from "../lib/account-profile";
import { clearLocalAccountData, notifyAccountDeleted } from "../lib/account-storage";
import { accountRequest } from "./account-controls";

export function AccountProfileForm({ accountId, email, profile, demo }: {
  accountId: string; email: string; profile?: AccountProfile; demo: boolean;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [details, setDetails] = useState(profile ?? emptyProfile);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [password, setPassword] = useState("");

  function update(key: keyof AccountProfile, value: string) {
    setDetails((previous) => ({ ...previous, [key]: value }));
    setStatus("");
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || demo) return;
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
        <span className="account-avatar profile-avatar" aria-hidden="true">{demo ? "D" : accountInitials(details, email)}</span>
        <div><h2>{accountDisplayName(details, demo)}</h2><p className="pro-muted break-all">{email}</p></div>
      </div>
      {demo ? <p className="pro-muted">This is a shared demo profile. Create your own account to personalize it.</p> : <form className="pro-form profile-form" onSubmit={saveProfile}>
        <div className="account-name-fields">
          <label>First name<input value={details.firstName} onChange={(event) => update("firstName", event.target.value)} autoComplete="given-name" maxLength={60} required /></label>
          <label>Last name<input value={details.lastName} onChange={(event) => update("lastName", event.target.value)} autoComplete="family-name" maxLength={60} required /></label>
        </div>
        <label>Email address<input value={email} readOnly type="email" /><small className="pro-muted">Your sign-in email.</small></label>
        <div className="account-name-fields">
          <label>Job title (optional)<input value={details.jobTitle} onChange={(event) => update("jobTitle", event.target.value)} maxLength={80} autoComplete="organization-title" placeholder="Product designer" /></label>
          <label>Company (optional)<input value={details.company} onChange={(event) => update("company", event.target.value)} maxLength={100} autoComplete="organization" placeholder="Company or team" /></label>
        </div>
        <label>About me (optional)<textarea value={details.about} onChange={(event) => update("about", event.target.value)} rows={4} maxLength={500} placeholder="A little about your work…" /><small className="pro-muted">{details.about.length}/500</small></label>
        {status && <p role="status" className="profile-success">{status}</p>}
        {error && <p role="alert" className="pro-error">{error}</p>}
        <div className="pro-actions justify-end"><button type="submit" className="pro-button" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button></div>
      </form>}
    </section>
    {!demo && <section className="pro-card account-danger-card"><h2>Delete account</h2>
      <p className="pro-muted">Permanently removes your account, profile and AI usage record. Projects and notifications stored in this browser will also be removed. Download any work you want to keep first.</p>
      <p className="pro-muted">Copies saved on other devices, downloaded files and hosting backups are managed separately.</p>
      <button type="button" className="pro-button pro-delete-confirm" onClick={() => { setDeleteError(""); setConfirmation(""); setPassword(""); dialog.current?.showModal(); }}><Trash2 size={16} aria-hidden="true" /> Delete account permanently</button>
      <dialog ref={dialog} className="pro-dialog" aria-labelledby="delete-account-title" onCancel={(event) => { event.preventDefault(); closeDelete(); }}>
        <form className="pro-form" onSubmit={permanentlyDelete}>
          <h2 id="delete-account-title">Permanently delete your account?</h2>
          <p>This action cannot be undone. Your account and access to its saved workspace will be removed.</p>
          <label>Current password<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required maxLength={128} /></label>
          <label>Type DELETE to confirm<input value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="off" required /></label>
          {deleteError && <p role="alert" className="pro-error">{deleteError}</p>}
          <div className="pro-actions justify-end"><button type="button" className="pro-button secondary" disabled={deleting} onClick={closeDelete}>Cancel</button><button type="submit" className="pro-button pro-delete-confirm" disabled={deleting || confirmation !== "DELETE" || !password}>{deleting ? "Deleting…" : "Delete account permanently"}</button></div>
        </form>
      </dialog>
    </section>}
  </>;
}
