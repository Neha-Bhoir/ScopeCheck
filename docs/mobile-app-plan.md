# ScopeCheck mobile app plan

## 1. Workspace polish

- Use one consistent action row above each workspace view. Place New project, Create template or New change request immediately beside the notification bell.
- Keep the graphite theme, with a compact top header and five thumb-friendly navigation destinations at the bottom: Projects, Templates, Changes, Analytics and Settings. The menu still provides Overview, plan information and sign-out.
- Keep the bottom bar above phone safe areas. Make dialogs scroll independently, retain their width while the calendar opens, and leave sufficient space for toasts.
- Audit 320px, 390px, 768px and desktop widths. Check creation, notes and checklist tabs, template editing, locked scope, added work, wrap-up, exports, notification dismissal, login and recovery on both plans.

## 2. Installable web app (PWA)

Use the existing Next.js application for the first mobile release. Add a web app manifest, standalone display mode, theme color, 192px and 512px app icons, maskable and Apple touch icons, and an explicit install action where browser support allows it. Explain Home Screen installation on iOS without forcing a prompt.

Add a versioned service worker. Cache only public static assets and a safe offline screen. Never cache account API responses, signed-in HTML, project details, AI requests, or password recovery responses. Clearly explain when a feature requires internet access. Existing account-scoped browser data remains available under the same origin; installing the app does not create cross-device sync.

## 3. Device notifications

The current notification center calculates alerts from browser-local projects while the workspace is open. It cannot reliably schedule notifications after the browser is closed. To support background notifications, add opt-in Web Push and store only the minimum reminder metadata needed on the server (account, project ID, due date, open-work status, time zone and reminder preference). Do not upload original notes or checklist content for this purpose.

Add authenticated subscription, update and unsubscribe endpoints, a server-side scheduled sender, server-only VAPID credentials and account-scoped subscription storage. Deduplicate sends by project, reminder type and due date. Remove expired subscriptions and stop delivery after logout, account deletion or opt-out. Notifications should use short generic text and open the relevant project when tapped. In-app unread state and dismissal continue to work; do not request notification permission until a user explicitly enables it.

Start with upcoming delivery, due today and overdue reminders. Avoid push notifications for routine checklist changes. iOS/iPadOS Web Push requires a Home Screen web app on supported versions. Test permission denial, unavailable browser support, expired subscription and isolated accounts. Do not enable background push on production before these checks pass.

## 4. Android APK (optional distribution)

A browser Home Screen shortcut installs the web app using the browser's installation flow. It does not produce a downloadable APK. If an APK or Play Store listing is needed, package the verified PWA using an Android Trusted Web Activity. Build a signed APK for Android testing (and an AAB for Play Store distribution if requested), configure Digital Asset Links at `/.well-known/assetlinks.json`, and verify notifications and launch behavior on actual devices. Keep the signing key outside the repository.

## Verification and rollout

### Workspace polish verification

Local browser checks at desktop, 320px, 390px and 768px verified the action row, bottom navigation, template creation, project creation, baseline locking, checklist completion, change-request creation, notification dismissal, analytics, settings, wrap-up and Markdown copy using synthetic demo data. The sign-in and signup layouts were reviewed on a phone-sized viewport; the locally disabled recovery page was also checked. Hardware install and background push validation are pending the PWA and Web Push stages.

- Run Vitest and the Next.js production build for each phase.
- Test responsive navigation and project lifecycle using synthetic accounts; preserve Free/Pro restrictions and browser data isolation.
- Test install, standalone mode, offline behavior, push permissions, delivery and deep links on Android Chrome and iOS Safari/Home Screen. Desktop browser emulation can verify layout but cannot establish actual OS installation or notification delivery.
- Deploy the workspace polish first, then the installable web app, then background notifications, and only then produce the optional Android package.

## References

- [Next.js PWA guide](https://nextjs.org/docs/app/guides/progressive-web-apps)
- [Web Push for iOS and iPadOS Home Screen apps](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)
- [Android Trusted Web Activity](https://developer.chrome.com/docs/android/trusted-web-activity)
