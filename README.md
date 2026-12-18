# ScopeCheck

**[Try ScopeCheck live](https://scopecheckapp.netlify.app/)**

Turn pasted requirements into a checklist, lock the original scope, and see what was delivered, missed, or added later.

## Run locally

With Node.js 24 and npm, run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000).

## Run tests

```sh
npm test
```

## Optional Gemini drafting

**Generate with AI** masks recognizable email addresses, phone numbers and credential values before hosted processing. Ordinary requirements populate the editable draft on success. Requirements tied to masked details can be approved or removed in a review dialog. Automated masking is limited, so use hosted AI only with non-confidential notes. If AI is unavailable, choose **Generate locally** or **Manual checklist**.

For local use, add these settings to `.env.local`, replace the placeholder privately, and restart the dev server. Bind it to localhost when testing with a key.

```dotenv
AI_DRAFT_ENABLED=true
GEMINI_API_KEY=replace-with-your-private-key
```

```sh
npm run dev -- --hostname 127.0.0.1
```

Hosted AI uses one server-side Gemini key. Free includes five successful AI generations per account, with no periodic reset. The manual checklist and local parser are available without an AI credit. Hosted AI is off by default in production. For Netlify configuration, abuse controls, and model and quota details, see [Gemini deployment and quotas](docs/gemini.md).

## ScopeCheck Pro deployment

The workspace is at `/dashboard`. Use the one-click demo to explore four sample projects, including 14 hours of added scope. Free accounts can create up to three projects. Pro costs ₹99. Checkout is unavailable. Regular accounts stay Free, including accounts with a legacy simulated upgrade. The separate demo account has Pro access.

Local development supports a private, ignored `.scopecheck-dev` account store. For production, set a stable server-only `SCOPECHECK_SESSION_SECRET` of at least 32 characters and `DATABASE_URL` for a PostgreSQL database. The application creates its account, AI trial, and rate-limit tables on first use. Use a TLS-enabled connection and grant table creation during initial setup. Use a separate database and secret for deploy previews. Existing projects and audit history are kept in the current browser and namespaced by account. Account records and hosted AI usage are server-side. A different browser will have its own project data.

Scope health combines readiness with deductions for unresolved risks and added hours. The exact calculation is in `src/lib/pro.ts`. Audit history is local to the project workspace.

## Architecture

See the [architecture diagram](docs/architecture.svg) for how the UI, project logic, and browser storage fit together.

See the [changelog](CHANGELOG.md) for recent updates.
