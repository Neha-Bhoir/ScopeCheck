# Gemini deployment and quotas

## Checklist extraction

The server sends the masked brief once with scope classification instructions and examples. After validating the structured response, it checks for standalone exclusions, client-supplied materials and common explicit handoff and revision phrases. This check preserves conflict flags, applies the same output limits and runs before private-item review. Exclusions stay in Original notes. Conditional, corrected and ambiguous wording still needs human review before locking the baseline.

Run `npm test -- src/app/api/ai/parse/route.test.ts src/lib/server/brief-review.test.ts` to replay synthetic briefs and incomplete model responses without sending data to Google.

## Model selection

ScopeCheck defaults to `gemini-3.5-flash-lite`, Google's recommended replacement for Gemini 2.5 Flash. Set the server-only `GEMINI_MODEL` to override the default. Existing deployments with the retired model configured should update or remove the override. Check model availability and pricing for your project and region before enabling hosted AI. [Model migration](https://aistudio.google.com/docs/whats-new-gemini-3.6#migrate-to-gemini-3-5-flash-lite) · [Pricing](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite) · [Regions](https://ai.google.dev/gemini-api/docs/available-regions)

Google applies free usage limits per project and model, including requests per minute, input tokens per minute, and requests per day where applicable. Daily request quotas reset at midnight Pacific time. Check the project’s current limits in AI Studio before choosing an ingress budget. Google may use free-tier content to improve its products. Only send non-sensitive, non-confidential material. [Rate limits](https://ai.google.dev/gemini-api/docs/rate-limits) · [Your active quotas](https://aistudio.google.com/rate-limit) · [Terms](https://ai.google.dev/gemini-api/terms)

## Netlify setup

1. Deploy with `AI_DRAFT_ENABLED` unset or `false`. Keep the key out of the repository, `netlify.toml`, build logs, and any `NEXT_PUBLIC_` variable.
2. Test the PostgreSQL-backed limits on a protected preview before adding a shared API key. Verify that excess requests get HTTP 429 with usable local suggestions, including across separate function instances. Check that the Netlify client IP is trustworthy for every public hostname and that no direct function URL bypasses the limits. The demo is open to visitors, so size the shared demo budget for your Gemini project’s quota before enabling it. [Netlify rate limiting](https://docs.netlify.com/manage/security/secure-access-to-sites/rate-limiting/)
3. In the Netlify dashboard, set `GEMINI_API_KEY` as a secret scoped to **Functions** for the intended deploy context. Set `GEMINI_MODEL` there if you need an override. After confirming ingress protection, set `AI_DRAFT_PROTECTED=true` and `AI_DRAFT_ENABLED=true` in the same context, then redeploy. The protection flag records an operator’s verification. Netlify’s ingress rules enforce the limit. Leave both flags disabled on the public site until those controls are in place. [Netlify environment variables](https://docs.netlify.com/build/environment-variables/overview/)
4. Smoke-test with a synthetic prompt only. Confirm the local parser works with AI disabled and the AI route stays closed when either production flag is unset. To turn it off, set `AI_DRAFT_ENABLED=false` and redeploy.

The response from `/api/ai/parse` includes a safe reason code when the local parser is used. `AI_DISABLED` means the feature flags are off, `AI_CONFIGURATION` means the server configuration or provider request was rejected, `AI_QUOTA` and `AI_RATE_LIMIT` indicate limits, and `AI_TIMEOUT`, `AI_OUTPUT` and `AI_UNAVAILABLE` indicate generation failures. Provider credentials and raw provider errors are never returned.

The authenticated Pro endpoint is `/api/ai/parse`. The previous `/api/ai-draft` path is closed. The Pro route accepts up to 8,000 characters of reviewed text and 24 suggestions, caps provider output, and stops waiting after 15 seconds. PostgreSQL provides a rolling limit of 15 requests per 10 minutes per IP on Netlify, with an additional shared demo ceiling of 60 per 10 minutes. Deploy and verify those limits before setting `AI_DRAFT_PROTECTED=true`. Quota, timeout, and configuration errors return local parser suggestions for review when possible.
