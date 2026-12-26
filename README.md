# ScopeCheck

**[Try ScopeCheck live](https://scopecheckapp.netlify.app/)**

Turn pasted requirements into a checklist, lock the original scope, and see what was delivered, missed, or added later.

[Explore the interactive workflow](https://scopecheckapp.netlify.app/#workflow) · [Contact us](https://scopecheckapp.netlify.app/contact) · [Terms & Conditions](https://scopecheckapp.netlify.app/terms) · [Privacy](https://scopecheckapp.netlify.app/privacy)

On phones, swipe up or down to step through the walkthrough. Short screens and reduced-motion mode offer direct controls and a stacked sign-off comparison.

Scroll through the four stages of the [sample pipeline](https://scopecheckapp.netlify.app/#pipeline), adjust [extra hours](https://scopecheckapp.netlify.app/#impact) and compare the original agreement with a [client sign-off](https://scopecheckapp.netlify.app/#handoff). [Frequently asked questions](https://scopecheckapp.netlify.app/#faq) cover drafting, plans, storage and exports. These examples use fictional data.

## Explore the workspace

[Open the demo](https://scopecheckapp.netlify.app/demo) to explore nine projects across Draft, Baseline Locked, In Delivery and Wrapped Up. The demo profile is read-only. This browser demo uses local parsing. For hosted AI and PDF extraction, use the demo sign-in on a configured deployment.

1. **Draft** a checklist from chat or email, or add items manually. Review vague or conflicting wording and set Urgent, High or Medium priority.
2. **Lock** the agreed checklist. Track completion against the original scope and record new requests separately. Readiness counts completed items out of all active items. Dropped items keep their reason.
3. **Check delivery** in Projects and Analytics. See stage counts, original versus extra hours, weekly and monthly activity, and upcoming tasks. The bell shows dismissible in-app alerts, including delivery reminders.
4. **Wrap up** after reviewing open items. Remaining open work is marked missed. Copy the Markdown summary or download JSON.

| Feature | Free | Signed-in Pro demo |
| --- | --- | --- |
| Projects | 3 | 3 personal + 9 samples |
| Manual checklist, local generation, baseline and readiness | Yes | Yes |
| Hosted AI when configured | 5 successful generations per account | Shared service limits apply |
| Templates | Browse | Use built-ins and save custom templates |
| Change requests | View history | Create, approve or defer to Phase 2 |
| Document import, hour estimates and cost impact | Locked | Included |
| Exports | Markdown and JSON | Also CSV and printable sign-off |

Demo and Free users can keep three personal projects at once. The nine read-only demo examples do not count. Only demo projects stay browser-local. Deleting a personal project frees a slot.

Registered users can start one seven-day trial per account. Pro costs ₹99 per 30 days with manual renewal. At expiry Free limits apply without deleting projects. Request Pro saves a 24-hour request. The owner arranges payment directly. Pending customers keep Free access. Decisions and expiry appear by email and in the notification bell.

### Owner approval

Use **Admin portal** in the landing page footer or open [/admin](https://scopecheckapp.netlify.app/admin). The existing owner signs in with a private ID and password. First-time enrollment is closed on the public site. Change password and Forgot password send a code to the configured owner mailbox. Keep credentials out of chat, logs and Git. Admin sessions expire after 20 minutes of inactivity or eight hours at most.

In **Users**, confirm **Suspend account** to revoke sessions and block new sign-ins. This preserves projects and subscription dates. Access restrictions cannot erase local browser copies. A suspended customer who verifies their password can submit one review per suspension within ten minutes of signing in. **Account reviews** shows pending messages. **Restore access** allows a fresh sign-in. **Keep suspended** closes the review, and you can still restore access later from Users. Email notifications retry through the scheduled queue.

**Deployment.** Use a separate production PostgreSQL database, with DATABASE_URL, SCOPECHECK_SESSION_SECRET and the existing verified mail provider (PASSWORD_RESET_PROVIDER, PASSWORD_RESET_FROM and its server API key) available to Netlify Functions. Do not share production secrets or databases with branch previews. Check scheduled function plan-notifications runs every minute. The first use creates request, session and mail state, and imports existing unexpired requests. Mail delivery retries up to four times. Sent means the provider accepted the message. A failed email never undoes an approved payment. Monitor failed deliveries in Requests and contact the customer directly.

**Review.** Match the exact account and ₹99 receipt independently. Record the transaction reference and confirm only after verification. A payment fingerprint can be used once. The approval starts 30 days of access. If time ran out, have the user request again and match the original payment without charging twice. No payment command is required.

## Install on mobile

On Android, open the [live site](https://scopecheckapp.netlify.app/) in Chrome and select **⋮ → Add to Home screen → Install** when offered. On iPhone, open Safari and choose **Share → Add to Home Screen**. Settings also offers **Install app** in supported browsers.

The home screen icon opens a short animation, then the dashboard for signed-in users or the homepage for visitors. Registered sessions created or renewed at standalone launch last 90 days. Signing out clears the cookie and password resets invalidate existing sessions. After opening a registered workspace online in production, the app caches a public shell and allows offline reopening for 24 hours after a verified save or refresh. Project and checklist changes persist in the account-specific browser copy. Browsers supporting Background Sync can send a pending IndexedDB snapshot even after closing. Otherwise reopen the app online to sync. The server checks account, plan and revision. Concurrent edits to one project may require a choice. Wait for Saved before clearing storage. Login, account changes and AI require internet. Background push is [planned](docs/mobile-app-plan.md).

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
npm run build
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


Local development supports a private, ignored `.scopecheck-dev` account store. For production, set a stable server-only `SCOPECHECK_SESSION_SECRET` of at least 32 characters and `DATABASE_URL` for a PostgreSQL database. The application creates its account, AI trial, and rate-limit tables on first use. Use a TLS-enabled connection and grant table creation during initial setup. Use a separate database and secret for deploy previews. Registered accounts use POST /api/workspace and an account-scoped device cache. The first visit imports cached projects, audit history and templates. PostgreSQL stores the current JSONB snapshot and one previous version per account with optimistic revision checks and cascading account deletion. Each request is limited to 2 MB. Sync retries on reconnect and compares individual records when devices diverge. Concurrent changes to the same record require a choice. Saving is automatic. Visible tabs refresh on focus, on return to the app and every 30 seconds. Removing a project clears the previous version. JSON backups are downloads, with no automatic reimport. Monitor Neon usage and maintain independent backups.

Scope health combines readiness with deductions for unresolved risks and added hours. The exact calculation is in `src/lib/pro.ts`. Audit history is local to the project workspace.

## Accounts and email recovery

Users can edit their profile, change their password or permanently delete their account in Settings. For recovery, enter the exact registered email address. The six-digit reset flow limits sends and incorrect guesses separately to three, with a 24-hour pause and a 60-second resend delay.

To enable recovery, configure PostgreSQL and the session secret above. Set these server-only variables in the deployment environment and redeploy. Use a separate random reset secret of at least 32 characters and a verified sender.

```dotenv
PASSWORD_RESET_ENABLED=true
PASSWORD_RESET_PROVIDER=brevo
PASSWORD_RESET_SECRET=replace-with-a-private-random-secret
PASSWORD_RESET_FROM=verified-sender@example.com
BREVO_API_KEY=replace-with-private-transactional-key
```

The Netlify configuration excludes only the public sender address (`PASSWORD_RESET_FROM`) from secret scanning because it is also listed on the Contact page. Use a public email address for this setting. Keep all credentials separate.

For Resend, use `PASSWORD_RESET_PROVIDER=resend` and `RESEND_API_KEY` instead. Keep credentials out of Git and browser variables. See the [recovery design](docs/password-reset-plan.md).

## Architecture

See the [architecture diagram](docs/architecture.svg) for how the UI, project logic, and browser storage fit together.

See the [changelog](CHANGELOG.md) for recent updates.
