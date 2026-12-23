# ScopeCheck mobile app plan

## 1. Workspace polish

- Use one consistent action row above each workspace view. Place New project, Create template or New change request immediately beside the notification bell.
- Keep the graphite theme, with a compact top header and five thumb-friendly navigation destinations at the bottom: Projects, Templates, Changes, Analytics and Settings. The menu still provides Overview, plan information and sign-out.
- Keep the bottom bar above phone safe areas. Make dialogs scroll independently, retain their width while the calendar opens, and leave sufficient space for toasts.
- Audit 320px, 390px, 768px and desktop widths. Check creation, notes and checklist tabs, template editing, locked scope, added work, wrap-up, exports, notification dismissal, login and recovery on both plans.

## 2. Installable web app (PWA)

ScopeCheck installs directly from the HTTPS site. In Android Chrome open the menu, select Add to Home screen and choose Install when offered. Settings also offers Install app when the browser supplies an install prompt. On iPhone use Safari, Share, Add to Home Screen.

The standalone app opens /dashboard or redirects to login. The production service worker caches only a generic offline screen. Workspace access requires internet. Installation does not sync browser-local projects across browsers or devices.

## 3. Device notifications

The current notification center calculates alerts from browser-local projects while the workspace is open. It cannot reliably schedule notifications after the browser is closed. To support background notifications, add opt-in Web Push and store only the minimum reminder metadata needed on the server (account, project ID, due date, open-work status, time zone and reminder preference). Do not upload original notes or checklist content for this purpose.

Add authenticated subscription, update and unsubscribe endpoints, a server-side scheduled sender, server-only VAPID credentials and account-scoped subscription storage. Deduplicate sends by project, reminder type and due date. Remove expired subscriptions and stop delivery after logout, account deletion or opt-out. Notifications should use short generic text and open the relevant project when tapped. In-app unread state and dismissal continue to work; do not request notification permission until a user explicitly enables it.

Start with upcoming delivery, due today and overdue reminders. Avoid push notifications for routine checklist changes. iOS/iPadOS Web Push requires a Home Screen web app on supported versions. Test permission denial, unavailable browser support, expired subscription and isolated accounts. Do not enable background push on production before these checks pass.

## Verification and rollout

### Workspace polish verification

Local browser checks at desktop, 320px, 390px and 768px verified the action row, bottom navigation, template creation, project creation, baseline locking, checklist completion, change-request creation, notification dismissal, analytics, settings, wrap-up and Markdown copy using synthetic demo data. The sign-in and signup layouts were reviewed on a phone-sized viewport; the locally disabled recovery page was also checked. Physical device installation and background push validation remain pending.

- Run Vitest and the Next.js production build for each phase.
- Test responsive navigation and project lifecycle using synthetic accounts; preserve Free/Pro restrictions and browser data isolation.
- Test install, standalone mode, offline behavior, push permissions, delivery and deep links on Android Chrome and iOS Safari/Home Screen. Desktop browser emulation can verify layout but cannot establish actual OS installation or notification delivery.
- Deploy the workspace polish first, then the installable web app, then background notifications.

## References

- [Next.js PWA guide](https://nextjs.org/docs/app/guides/progressive-web-apps)
- [Web Push for iOS and iPadOS Home Screen apps](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)
