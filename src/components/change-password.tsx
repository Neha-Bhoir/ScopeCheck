"use client";

import Link from "next/link";
import { KeyRound } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { accountRequest } from "./account-controls";

export function ChangePassword() {
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  function close() {
    if (busy) return;
    form.current?.reset();
    setError("");
    dialog.current?.close();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const currentPassword = String(fields.get("currentPassword") ?? "");
    const newPassword = String(fields.get("newPassword") ?? "");
    const confirmation = String(fields.get("confirmation") ?? "");
    setError("");
    if (newPassword !== confirmation) return setError("New passwords do not match.");
    if (currentPassword === newPassword) return setError("Choose a different new password.");
    setBusy(true);
    try {
      await accountRequest({ action: "change-password", currentPassword, newPassword, confirmation });
      form.current?.reset();
      dialog.current?.close();
      setStatus("Password changed. Other sessions will need to sign in again.");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not change your password.");
      if (form.current) {
        const current = form.current.elements.namedItem("currentPassword");
        if (current instanceof HTMLInputElement) current.value = "";
      }
    } finally { setBusy(false); }
  }

  return <section className="pro-card account-security-card">
    <div className="account-settings-row">
      <div><h2>Password</h2><p className="pro-muted">Manage your sign-in credentials.</p></div>
      <button type="button" className="pro-button secondary" onClick={() => { setStatus(""); setError(""); form.current?.reset(); dialog.current?.showModal(); }}><KeyRound size={16} /> Change password</button>
    </div>
    {status && <p role="status" className="profile-success">{status}</p>}
    <dialog ref={dialog} className="pro-dialog" aria-labelledby="change-password-title" onCancel={(event) => { event.preventDefault(); close(); }}>
      <form ref={form} className="pro-form" onSubmit={submit}>
        <h2 id="change-password-title">Change password</h2>
        <label>Current password<input name="currentPassword" type="password" autoComplete="current-password" required maxLength={128} /></label>
        <label>New password<input name="newPassword" type="password" autoComplete="new-password" required minLength={8} maxLength={128} /></label>
        <label>Confirm new password<input name="confirmation" type="password" autoComplete="new-password" required minLength={8} maxLength={128} /></label>
        <div className="password-help"><p className="pro-muted">At least 8 characters.</p><Link href="/forgot-password" onClick={(event) => { if (busy) event.preventDefault(); else close(); }} aria-disabled={busy}>Forgot password?</Link></div>
        {error && <p role="alert" className="pro-error">{error}</p>}
        <div className="pro-actions justify-end"><button type="button" className="pro-button secondary" onClick={close} disabled={busy}>Cancel</button><button type="submit" className="pro-button" disabled={busy}>{busy ? "Changing…" : "Change password"}</button></div>
      </form>
    </dialog>
  </section>;
}
