# ScopeCheck notification plan

## Purpose

Notify users when something needs attention in a project. Keep everyday checklist activity in the existing audit timeline.

## Notification types

| Trigger | Notification | Action |
| --- | --- | --- |
| A draft contains vague or conflicting requirements | Review checklist items | Open the draft and review the flagged items. Private requirements use the existing dedicated approval dialog. |
| A baseline is locked and a new change request is submitted | Change awaiting review | Open the Change Requests inbox |
| A project is approaching its optional delivery date with unfinished work | Delivery due soon | Open the project and see open items |
| A delivery date passes while work remains open | Delivery overdue | Open the project |
| Wrap-up leaves unfinished requirements | Missed work summary | Open the wrapped-up project |

Successful edits, exports, and saves may use a short confirmation toast. Routine edits should never create unread notifications.

## UX

- Add a bell at the top of the workspace with an unread-count badge. Keep it stable across navigation.
- Clicking the bell opens a compact list of unread alerts, grouped by project.
- Clicking a notification marks it read, closes the popover, and opens the relevant project or review view. Provide a dismiss action and a Mark all read option.
- Display at most one temporary toast at a time. Expire it after five seconds or immediately on click or dismissal.
- Keep read/dismissed alerts from returning on refresh. Regenerate only when a meaningful new event occurs.

## Implementation phases

1. **In-app alerts**. Derive actionable events from the current account's projects, pending change decisions, review flags and wrap-up state. Give each event a stable identifier and persist read/dismissed identifiers in account-specific browser storage. Add Vitest tests for duplicates, deletion, read state, and account isolation.
2. **Optional delivery dates**. The current project model has no delivery date. Add an optional date in project settings, migrate old projects safely, and check for open work within two days of that date. A missing date creates no reminder. Re-check when the workspace opens and at local midnight. A wrapped-up project creates no due-date alerts.
3. **Background reminders**, only if needed. Browser-only storage can support reminders while the app is open. Reliable email or push reminders when it is closed would require server-side project data, a scheduler, explicit opt-in and notification preferences.

Keep the notification center available on both Free and Pro. Action links must enforce the existing plan restrictions. Do not generate upgrade reminders or alerts for features a user cannot access.

## Implementation status

The in-app bell, unread count, project-grouped notifications, read/dismiss actions, five-second actionable toast and optional delivery dates have been implemented. Delivery dates can be set during project creation or from the project header. Reminders are checked while the account workspace is open. Background email or push delivery remains a future phase.
