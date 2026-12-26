"use client";

import { Bell, CalendarClock, CheckCircle2, ClipboardCheck, Inbox, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { localDateKey } from "../lib/delivery-date";
import { subscriptionNotifications, markNotificationsRead, notificationReadKey, readNotifications, workspaceNotifications, type WorkspaceNotification } from "../lib/notifications";
import type { Project } from "../lib/projects";

function browserStorage() {
  try { return window.localStorage; } catch { return undefined; }
}

const icons = { subscription: Bell, overdue: CalendarClock, delivery: CalendarClock, change: Inbox, review: ClipboardCheck, missed: ClipboardCheck };

function NotificationIcon({ item }: { item: WorkspaceNotification }) {
  const Icon = icons[item.kind];
  return <span className="notification-icon" data-kind={item.kind}><Icon size={17} aria-hidden="true" /></span>;
}

export function NotificationCenter({ events, accountId, projects, pro, ready, onOpen }: {
  events?: import("../lib/admin").PlanEvent[]; accountId: string; projects: readonly Project[]; pro: boolean; ready: boolean;
  onOpen: (notification: WorkspaceNotification) => void;
}) {
  const [today, setToday] = useState<string>();
  const [read, setRead] = useState<Set<string>>(new Set());
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<WorkspaceNotification>();
  const seen = useRef(new Set<string>());
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setRead(readNotifications(browserStorage(), accountId));
    setLoaded(true);
    const storageChanged = (event: StorageEvent) => {
      if (event.key === notificationReadKey(accountId)) {
        setRead((previous) => new Set([...previous, ...readNotifications(browserStorage(), accountId)]));
      }
    };
    window.addEventListener("storage", storageChanged);
    return () => window.removeEventListener("storage", storageChanged);
  }, [accountId]);

  useEffect(() => {
    let timer: number;
    function refreshDate() {
      window.clearTimeout(timer);
      const now = new Date();
      setToday(localDateKey(now));
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = window.setTimeout(refreshDate, midnight.getTime() - now.getTime() + 50);
    }
    refreshDate();
    window.addEventListener("focus", refreshDate);
    document.addEventListener("visibilitychange", refreshDate);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", refreshDate);
      document.removeEventListener("visibilitychange", refreshDate);
    };
  }, []);

  const notifications = useMemo(() => today && ready ? [...subscriptionNotifications(events), ...workspaceNotifications(projects, pro, today)] : [], [events, projects, pro, today, ready]);
  const unread = loaded ? notifications.filter((item) => !read.has(item.id)) : [];
  const activeToast = toast && unread.find((item) => item.id === toast.id);
  const groups = new Map<string, WorkspaceNotification[]>();
  for (const item of unread) groups.set(item.projectId, [...(groups.get(item.projectId) ?? []), item]);

  useEffect(() => {
    if (!loaded || !ready || !today) return;
    const fresh = notifications.filter((item) => !read.has(item.id) && !seen.current.has(item.id));
    for (const item of notifications) seen.current.add(item.id);
    if (fresh.length) setToast(fresh[0]);
  }, [notifications, read, loaded, ready, today]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(undefined), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setOpen(false); trigger.current?.focus(); }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  function dismiss(ids: string[]) {
    setRead(markNotificationsRead(browserStorage(), accountId, read, ids));
    if (toast && ids.includes(toast.id)) setToast(undefined);
  }

  function select(item: WorkspaceNotification) {
    dismiss([item.id]);
    setOpen(false);
    onOpen(item);
  }

  return <div ref={root} className="notification-center">
    <button ref={trigger} type="button" className="notification-bell" aria-label={`Notifications${unread.length ? `, ${unread.length} unread` : ""}`}
      aria-expanded={open} aria-controls="workspace-notifications" onClick={() => { setOpen(!open); setToast(undefined); }}>
      <Bell size={19} aria-hidden="true" />
      {unread.length > 0 && <span className="notification-count">{unread.length > 99 ? "99+" : unread.length}</span>}
    </button>
    {open && <section id="workspace-notifications" className="notification-popover" aria-label="Notifications">
      <header><div><h2>Notifications</h2><p className="pro-muted">{unread.length ? `${unread.length} unread` : "You're all caught up"}</p></div>
        {unread.length > 0 && <button className="pro-control notification-link" type="button" onClick={() => dismiss(unread.map((item) => item.id))}>Mark all read</button>}
      </header>
      {unread.length === 0 ? <div className="notification-empty"><CheckCircle2 size={24} aria-hidden="true" /><p>No pending notifications</p></div> :
        <div className="notification-list">{[...groups.values()].map((items) => <section key={items[0].projectId} aria-label={items[0].projectTitle}>
          <h3>{items[0].projectTitle}</h3>
          {items.map((item) => <div key={item.id} className="notification-row">
            <button type="button" className="notification-item" onClick={() => select(item)}><NotificationIcon item={item} />
              <span><strong>{item.title}</strong><small>{item.description}</small></span>
            </button>
            <button type="button" className="notification-dismiss" aria-label={`Dismiss ${item.title} for ${item.projectTitle}`} onClick={() => dismiss([item.id])}><X size={15} aria-hidden="true" /></button>
          </div>)}
        </section>)}</div>}
    </section>}
    {activeToast && !open && <div className="notification-toast" role="status">
      <button type="button" className="notification-item" onClick={() => select(activeToast)}><NotificationIcon item={activeToast} /><span><strong>{activeToast.title}</strong><small>{activeToast.projectTitle}</small></span></button>
      <button type="button" className="notification-dismiss" aria-label="Dismiss notification" onClick={() => dismiss([activeToast.id])}><X size={17} aria-hidden="true" /></button>
    </div>}
  </div>;
}
