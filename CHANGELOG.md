# Changelog

## AI checklist extraction

- Separate client-supplied assets and excluded scope from actionable work. Check the redacted brief for missed draft deadlines and feedback rounds before returning the checklist.

## Offline workspace

- Reopen recent projects offline, edit checklists and generate drafts locally. Pending changes retry on reconnect, including background delivery on supported browsers.

## Account cloud sync

- Fixed stale device revisions that could block a second edit or bring back a deleted project.

- Registered workspaces sync to PostgreSQL with offline edits, revision checks and device recovery. Demo projects stay local.
- Project changes save automatically. Returning to the app checks for updates from other devices. Removed manual backup and device controls from Settings.


## Owner administration

- Added mobile and desktop owner access, customer and subscription views, payment confirmation and decision history.
- Replaced email drafts and the approval command with 24-hour requests, transactional email and bell notifications.
- Updated privacy and terms for admin access and payment records.

## Unreleased

- Added the demo banner and three personal project slots, seven-day Pro trials, manual ₹99 activation and automatic expiry.

- Removed the dashboard fade and vertical movement when switching workspace sections.

- Added five projects to new and existing demo workspaces, including change decisions, cost estimates and a completed sign-off example.

- Combined simultaneous home logo animation updates into one draw per frame and avoided redundant canvas resizing.

- Matched sign-in and registration to the graphite landing page, with desktop hero artwork and compact mobile forms.

- Updated Free and Pro cards with staggered feature reveals and a compact mobile layout.

- Kept pinned panels stationary, added subtle workflow title shine and reset the landing page to the hero on refresh. Shortened the delay between wheel gestures and smoothed touch momentum.

- Redesigned the workflow and impact previews, added 15-minute estimate adjustments and enabled sign-in and registration page prefetching.

- Smoothed the hero transition and made each vertical swipe advance or reverse one step in the workflow, project pipeline and sign-off. Fast flicks stop at the next walkthrough boundary.

- FAQ answers now expand and collapse smoothly, including when switching questions. Reduced motion keeps the transition instant.

- Moved the hero higher and removed the flat reload placeholder. All four plates appear immediately with equal spacing and settle together over 1.6 seconds. Reduced motion shows the finished stack immediately.

- Restored the original fixed hero ellipses. Highlights now follow their outlines, and a soft reflection crosses the headline with a pause between passes.

- Added smooth landing page scrolling, a graphite scrollbar, animated orbital lines and an expandable FAQ. The pipeline and sign-off now advance on scroll with a reduced-motion layout.

- Added a scroll-through walkthrough, interactive sample pipeline, cost and time slider, and before/after handoff preview. Fixed Netlify deployments blocked by the intentionally public contact address.

- Redesigned the homepage with a reactive 3D checkmark, a four-stage scope walkthrough, reduced-motion fallback and one demo entry in navigation. Added Contact, Terms, GitHub links and a shared privacy layout. Refined workspace project cards.

### Mobile and workspace

- Added browser installation, standalone launch, home screen icons and an offline notice. The service worker keeps account pages and API responses out of its cache.
- Added bottom navigation, mobile Notes and Checklist views, touch-friendly forms and a compact delivery calendar that floats above the project dialog.
- Aligned project, template and change actions beside the notification bell. Updated graphite menus, keyboard focus, scrollbars, plan cards and the upgrade dialog.
- Added dismissible in-app reminders with account-specific read state. Background push remains planned.

### Accounts and access

- Added profile editing, password changes, permanent account deletion and email code recovery with resend and failed-attempt limits. Demo settings show a locked sample profile.
- Enforced the three-project Free limit and removed simulated upgrades. The separate Pro demo includes four pipeline stages. Checkout remains unavailable.
- Added a privacy page, clearer sign-in and plan comparison, and a browser-only demo fallback.

### Drafting and delivery

- Added manual entry, paragraph parsing, duplicate handling and vague or conflicting wording flags. Migrated older priorities to Urgent, High and Medium.
- Added managed Gemini extraction, five successful Free generations per account, masking of recognized sensitive values, review of affected suggestions and local fallback.
- Added four built-in templates, reusable custom templates and a cross-project change inbox with approval and Phase 2 deferral.
- Added project progress and health, scope comparison, hour estimates, cost and delay impact, and audit history.
- Added Analytics charts, activity summaries and upcoming checklist items. Added CSV and printable client sign-off alongside Markdown and JSON.
- Added confirmed project deletion and wrap-up review of missed and dropped items.

## Earlier milestones

These entries describe earlier versions. See the README for current behavior.

- Added four demo pipeline stages, readiness bars and health badges, project templates, the change-request inbox, optional cost and delay estimates, scope comparison, and wording prompts for vague requirements.

- Added a browser-only demo fallback, refreshed the landing page and plan comparison, and added a privacy policy.

- Added the ScopeCheck Pro landing page, demo and account flows, pipeline, estimated hours, audit timeline, document import, and client sign-off exports.

- Added opt-in Gemini drafting with an editable text-sharing preview and a separate review step before applying suggestions. The local parser remains the default, and AI is disabled by default in production.
- Turn pasted paragraphs into checklist items, remove common request filler, suggest priorities, and flag subjective wording for review.
- Made **Start a project** the main dashboard action, labeled sample projects, and moved sample reset under **Sample options**. The dashboard opens a real project first when one exists.
- Added separate **Notes** and **Checklist** views on mobile. Generating a draft opens the checklist automatically, and desktop keeps both panels visible.
- Added **Open** and **Open must-haves** filters during delivery. The readiness card now shows the completed and active item counts and the number of open must-haves.
