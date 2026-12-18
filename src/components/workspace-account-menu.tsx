"use client";

import Link from "next/link";
import { ChevronUp, Settings, UserRound } from "lucide-react";
import { useEffect, useRef } from "react";
import { accountDisplayName, accountInitials, type AccountProfile } from "../lib/account-profile";
import { SignOut } from "./account-controls";

export function WorkspaceAccountMenu({ email, profile, demo, localDemo, onNavigate }: {
  email: string; profile?: Pick<AccountProfile, "firstName" | "lastName">; demo: boolean; localDemo: boolean; onNavigate?: () => void;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  function close() {
    if (menu.current) menu.current.open = false;
    onNavigate?.();
  }
  useEffect(() => {
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !menu.current?.contains(event.target) && menu.current) menu.current.open = false;
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && menu.current?.open) {
        menu.current.open = false;
        menu.current.querySelector("summary")?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  return <details ref={menu} className="workspace-account-menu">
    <summary className="account-menu-trigger">
      <span className="account-avatar" aria-hidden="true">{demo ? "D" : accountInitials(profile, email)}</span>
      <span className="account-menu-identity"><strong>{accountDisplayName(profile, demo)}</strong><small title={email}>{email}</small></span>
      <ChevronUp size={16} className="account-menu-chevron" aria-hidden="true" />
    </summary>
    <div className="account-menu-panel" aria-label="Account options">
      {!localDemo && <Link href="/profile" onClick={close}><UserRound size={16} aria-hidden="true" /> My profile</Link>}
      <Link href={localDemo ? "/demo?view=settings" : "/settings"} onClick={close}><Settings size={16} aria-hidden="true" /> Settings</Link>
      {localDemo ? <Link href="/" onClick={close}>Exit demo</Link> : <SignOut />}
    </div>
  </details>;
}
