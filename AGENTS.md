# ScopeCheck repository guide

Use Next.js with TypeScript, Tailwind CSS for styling, and Vitest for `*.test.ts` files. See [SPEC.md](SPEC.md) for product behavior and [the architecture diagram](docs/architecture.svg) for how the modules fit together.

## Modules

- `src/app/` and `src/components/` contain routes and UI components.
- `projects.ts` creates projects and loads sample projects on first use.
- `draftChecklist.ts` turns pasted notes into draft checklist items.
- `scope.ts` locks the baseline, tracks status and priority, and calculates readiness and missed work.
- `export.ts` formats Markdown and JSON exports at wrap-up.
- `storage.ts` saves and loads project data and the sample setup flag in `localStorage`.
- `notifications.ts` derives actionable workspace alerts and keeps read state account-specific.
- `delivery-date.ts` validates optional delivery dates and calculates calendar-day reminders.
- `account-profile.ts` validates personal profile fields and `account-storage.ts` handles account-scoped browser cleanup.
- `pro.ts` calculates scope health, records hours and audit events, and exports CSV.
- `src/lib/server/` handles authenticated accounts, encrypted provider keys, session signing, provider calls, and shared rate limits.
- `password-reset.ts`, `password-reset-store.ts` and `password-reset-mail.ts` handle password recovery, PostgreSQL transactions and transactional email.

## Rules

- Always write Vitest tests for logic files before or alongside the logic changes.
- Keep application logic separate from UI components.
- Never add heavy backend dependencies unless the feature requires them.
- Always check relevant edge cases before finishing a change.
- Keep API keys out of browser state, responses, logs, and `NEXT_PUBLIC_` variables. Test provider calls with synthetic fixtures and mocks.
- Apply plan and origin checks on server routes. Keep the local parser available when provider calls fail.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
