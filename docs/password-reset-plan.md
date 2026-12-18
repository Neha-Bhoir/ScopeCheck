# Email password recovery plan

## Provider and flow

Use Brevo for the free deployment. Its free plan currently includes 300 emails per day. Verify an owned sender mailbox; Brevo may temporarily rewrite free or unauthenticated sender addresses to its compliant sending domain. A verified custom domain is preferable for long-term deliverability. Resend remains supported for deployments with a verified sending domain.

1. User selects Forgot password from Sign in or Change password, then enters their registered email.
2. Server responds with the same generic acknowledgement for existing and non-existing addresses.
3. Generate a cryptographically random six-digit code, send it by email and store only a keyed digest of it with an expiry, account ID and attempt counter in PostgreSQL.
4. User enters the code. Verify it atomically and issue a short-lived, one-time reset authorization limited to password recovery.
5. Let the user enter and confirm a new password. Consume the authorization atomically, replace the salted password hash and rotate the account session version. Return the user to Sign in and send a password-changed notification.

## Limits and security

- Code expires after 10 minutes. Allow three OTP sends per email, then block further sends for 24 hours from the third send. Three incorrect codes block verification and resends for 24 hours from the third error. Resends invalidate the previous code and have a 60-second cooldown. Failed verification counts persist across resends.
- Apply per-IP, per-email and shared server-side rate limits. Never disclose whether an email exists.
- Keep the email sending key and OTP digest secret in server-only environment variables. Keep codes, passwords and tokens out of logs and browser storage.
- Check origin, input size, account eligibility and reset authorization. Use a database transaction for one-time consumption and credential update.
- Test expired, invalid, replayed and concurrent codes, nonexistent accounts, provider errors and session revocation using mocked mail delivery.

## Deployment dependency

Verify the sender mailbox in Brevo, create an API key and enable in a protected deployment first. The code is implemented. The following server-only environment variables are required in the intended Netlify Functions deploy context:

```dotenv
PASSWORD_RESET_ENABLED=true
PASSWORD_RESET_SECRET=replace-with-a-private-random-secret-at-least-32-characters
PASSWORD_RESET_PROVIDER=brevo
BREVO_API_KEY=replace-with-a-private-api-key
PASSWORD_RESET_FROM=your-verified-sender@example.com
```

The existing `DATABASE_URL` and `SCOPECHECK_SESSION_SECRET` are required. The password reset table is created lazily when recovery is first used, so disabled recovery does not change normal account initialization. The database user must have permission to create that table with a reference to the accounts table. Keep recovery disabled until the sender, database migration and rate limits are tested in a protected environment.

Requests are capped at six per email, 12 per IP and 30 shared per ten minutes, plus 40 shared requests per rolling day. Actual OTP sends are limited separately in PostgreSQL. A failed provider call consumes a send slot, and successful password resets do not reset the send quota. Successful recovery also sends a password-change notice. The reset authorization expires after five minutes and is held in a scoped HTTP-only cookie. The code expires after ten minutes, and only the digest is stored. Unknown addresses, cooldown and email-provider failures return the same generic acknowledgement. The public reset page displays an unavailable state until configuration is present.

After enabling, use a synthetic account and controlled mailbox to verify receipt, resend, code expiry and successful sign-in with the new password. Confirm the old session is rejected. To disable recovery, set `PASSWORD_RESET_ENABLED=false` and redeploy.

For a Resend deployment, set `PASSWORD_RESET_PROVIDER=resend`, use `RESEND_API_KEY` and a verified sender domain instead.

References: [Brevo free limits](https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan), [Brevo sender verification](https://help.brevo.com/hc/en-us/articles/208836149-Create-a-new-sender-From-name-and-From-email), [Brevo sender rewriting](https://help.brevo.com/hc/en-us/articles/14925263522578-Comply-with-Gmail-Yahoo-and-Microsoft-s-requirements-for-email-senders), [OWASP Forgot Password guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html), [Resend email API](https://resend.com/features/email-api), [Resend API key permissions](https://resend.com/changelog/new-api-key-permissions).
