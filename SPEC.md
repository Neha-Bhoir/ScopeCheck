# ScopeCheck

ScopeCheck turns requirements from chat or email into a checklist a team can review, lock, and track through delivery.

## Main features

- **Sample projects.** On first use, show two sample projects on the dashboard so users can explore the checklist and delivery views.
- **Draft the checklist.** Paste the original notes and generate a draft with one item per deliverable or requirement. Keep the notes visible so the user can check details, edit wording, add omissions, and remove duplicates before locking.
- **Lock the starting scope.** Save the reviewed checklist as the baseline. After locking, its wording and membership are fixed. Users can still update completion status.
- **Track delivery.** Mark items done or open. Show the original scope and work added after the lock in separate sections, with done and open counts for each.
- **Priorities and readiness.** Give each item a priority of Urgent, High, or Medium. At the top of the project view, show overall readiness as the percentage of non-dropped items that are done. Count all priorities equally across the original scope and added work.
- **Record changes.** Add new work to the same project after the lock. Record when each item was added and allow an optional reason. Keep dropped items visible with a reason so they remain part of the scope history.
- **Wrap up.** Show which items were delivered, which were dropped, and which were still open at wrap-up. Open items count as missed at that point. Keep the original and added-work counts separate.
- **Export at wrap-up.** Let users copy a Markdown summary to the clipboard or download the project as a JSON file.
- **Save in the browser.** Automatically save projects and their changes in browser storage so users can resume after refreshing.
- **Delete a project.** Confirm deletion from the project view, then return to the projects list. Deletion removes the project and its history from browser storage.

## User flow

On first use, the dashboard opens with two sample projects.

1. Create a project, paste the notes, and generate a draft checklist.
2. Compare the checklist with the notes, resolve unclear requirements, and edit the draft until it matches the agreed scope.
3. Confirm the lock to save the starting scope.
4. Update completion status as work progresses. Record new requests under added work and mark any agreed removals as dropped.
5. Wrap up the project and review done, missed, and dropped items for both the original scope and added work. Copy the Markdown summary or download JSON if needed.

## Edge cases

- Reject blank notes and prevent locking an empty checklist. If no draft can be generated, keep the pasted notes and let the user retry or add items manually.
- Flag vague or conflicting requirements for review. The user decides what belongs in the checklist before locking.
- Adding or dropping work after the lock preserves the baseline. If a baseline requirement is replaced, mark the original as dropped with a reason and add the replacement as new work.
- If an item is marked done by mistake, it can be returned to open before wrap-up. Show open items before the user confirms wrap-up so they can correct any status first.
- If every item is dropped or the checklist is empty, display “No items to track” in place of a readiness percentage.
- Remember in browser storage that the sample projects were loaded so they are only created once, even if the dashboard later becomes empty.
