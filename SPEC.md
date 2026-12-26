# ScopeCheck

ScopeCheck turns requirements from chat or email into a checklist a team can review, lock, and track through delivery.

## Main features

- **Sample projects.** Show four sample projects in the demo, one per pipeline stage.
- **Draft the checklist.** Paste the original notes and generate a draft with one item per deliverable or requirement. Keep the notes visible so the user can check details, edit wording, add omissions, and remove duplicates before locking.
- **Lock the starting scope.** Save the reviewed checklist as the baseline. After locking, its wording and membership are fixed. Users can still update completion status.
- **Track delivery.** Mark items done or open. Show the original scope and work added after the lock in separate sections, with done and open counts for each.
- **Priorities and readiness.** Give each item a priority of Urgent, High, or Medium. At the top of the project view, show overall readiness as the percentage of non-dropped items that are done. Count all priorities equally across the original scope and added work.
- **Record changes.** On Pro, add new work to the same project after the lock. Record when each item was added and allow an optional reason. Keep dropped items visible with a reason so they remain part of the scope history.
- **Wrap up.** Show which items were delivered, which were dropped, and which were still open at wrap-up. Open items count as missed at that point. Keep the original and added-work counts separate.
- **Export at wrap-up.** Let users copy a Markdown summary to the clipboard or download the project as a JSON file.
- **Save in the browser.** Automatically save projects and their changes in browser storage so users can resume after refreshing.
- **Delete a project.** Confirm deletion from the project view, then return to the projects list. Deletion removes the project and its history from browser storage.

## User flow

Start with a Free account or open the separate Pro demo.

1. Create a project with an optional delivery date. Add items manually or generate a draft from pasted notes.
2. Compare the checklist with the notes, resolve unclear requirements, and edit the draft until it matches the agreed scope.
3. Confirm the lock to save the starting scope.
4. Update completion status as work progresses. On Pro, record new requests under added work and mark any agreed removals as dropped.
5. Wrap up the project and review done, missed, and dropped items for both the original scope and added work. Copy the Markdown summary or download JSON if needed.

## Edge cases

- Reject blank notes and prevent locking an empty checklist. If no draft can be generated, keep the pasted notes and let the user retry or add items manually.
- Flag vague or conflicting requirements for review. The user decides what belongs in the checklist before locking.
- Adding or dropping work after the lock preserves the baseline. If a baseline requirement is replaced, mark the original as dropped with a reason and add the replacement as new work.
- If an item is marked done by mistake, it can be returned to open before wrap-up. Show open items before the user confirms wrap-up so they can correct any status first.
- If every item is dropped or the checklist is empty, display “No items to track” in place of a readiness percentage.
- Remember in browser storage that the sample projects were loaded so they are only created once, even if the dashboard later becomes empty.

## Workspace and accounts

- Free supports three projects and five successful hosted AI generations per account. Keep manual drafting and local fallback available. Preserve original notes and let users accept or remove suggestions associated with masked details.
- Pro adds document import, template use and creation, change approval or deferral, estimates, rate-based impact, CSV and printable sign-off. Keep the demo profile locked and separate from personal accounts.
- Show project progress, health, scope differences and history. Summarize stages, hours, changes and upcoming work across projects in Analytics.
- Keep reminders dismissible and account-specific. Support profile updates, password changes, email recovery and confirmed account deletion.
- Support browser installation and standalone launch. Cache a public app shell for offline projects and checklists. Keep private pages and API responses out of the service worker cache. Retry unsaved work automatically on reconnect. See the [mobile plan](docs/mobile-app-plan.md) for pending background notifications.
