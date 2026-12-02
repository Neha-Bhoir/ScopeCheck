# ScopeCheck repository guide

Use Next.js with TypeScript, Tailwind CSS for styling, and Vitest for `*.test.ts` files. See [SPEC.md](SPEC.md) for product behavior and [the architecture diagram](docs/architecture.svg) for how the modules fit together.

## Modules

- `src/app/` and `src/components/` contain routes and UI components.
- `projects.ts` creates projects and loads sample projects on first use.
- `draftChecklist.ts` turns pasted notes into draft checklist items.
- `scope.ts` locks the baseline, tracks status and priority, and calculates readiness and missed work.
- `export.ts` formats Markdown and JSON exports at wrap-up.
- `storage.ts` saves and loads project data and the sample setup flag in `localStorage`.

## Rules

- Always write Vitest tests for logic files before or alongside the logic changes.
- Keep application logic separate from UI components.
- Never add heavy backend dependencies unless the feature requires them.
- Always check relevant edge cases before finishing a change.
