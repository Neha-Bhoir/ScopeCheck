import { AI_ITEM_LIMIT, AI_ITEM_TEXT_LIMIT, readDraftSuggestions } from "../../../../lib/ai-draft";
import { draftChecklist, trimChecklistText } from "../../../../lib/draftChecklist";
import { clientBucket, consumeLimit, readAiTrial, reserveAiTrial, releaseAiTrial } from "../../../../lib/server/accounts";
import { JsonTooLarge, readBoundedJson } from "../../../../lib/server/bounded-json";
import { aiDraftEnabled, geminiConfig, generateGeminiDraft, GeminiDraftError } from "../../../../lib/server/gemini-draft";
import { partitionSensitiveDraft, redactDraftText } from "../../../../lib/sensitive-draft";
import { apiJson, getAccount, sameOrigin } from "../../../../lib/server/session";

export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!sameOrigin(request)) return apiJson({ error: "Invalid origin." }, 403);
  const account = await getAccount();
  if (!account) return apiJson({ error: "Sign in to extract a brief." }, 401);
  try {
    return apiJson({ remaining: account.plan === "free" ? await readAiTrial(account.id) : null });
  } catch {
    return apiJson({ error: "AI usage is temporarily unavailable." }, 503);
  }
}

export async function POST(request: Request) {
  if (!sameOrigin(request) || request.headers.get("content-type")?.split(";")[0] !== "application/json") return apiJson({ error: "Send the reviewed brief as JSON." }, 415);
  const account = await getAccount();
  if (!account) return apiJson({ error: "Sign in to extract a brief." }, 401);

  let text: string;
  try {
    const body = await readBoundedJson(request, 52_000);
    if (!body || typeof body !== "object" || !("text" in body) || Object.keys(body).length !== 1 || typeof body.text !== "string" || !trimChecklistText(body.text)) {
      return apiJson({ error: "Paste the requirements first." }, 400);
    }
    if (body.text.length > 8000) throw new JsonTooLarge();
    text = redactDraftText(body.text);
  } catch (error) {
    return error instanceof JsonTooLarge ? apiJson({ error: "Use at most 8,000 characters for AI extraction." }, 413) : apiJson({ error: "Invalid brief." }, 400);
  }

  const fallback = (message = "Using local parser", status = 200, reason?: string) => {
    const parsed = draftChecklist(text);
    const items = parsed.filter((item) => item.text.length <= AI_ITEM_TEXT_LIMIT).slice(0, AI_ITEM_LIMIT);
    const notice = items.length === parsed.length ? message : `${message}. This preview omits long or excess items. Use Quick parse for the full draft.`;
    return apiJson({ source: "local", notice, items: readDraftSuggestions({ items }) ?? [], ...(reason ? { reason } : {}) }, status);
  };

  const free = account.plan === "free";
  let trialReserved = false;
  try {
    if (free && await readAiTrial(account.id) === 0) return trialExhausted();
    const config = geminiConfig();
    if (!config || !aiDraftEnabled()) {
      return fallback(undefined, 200, !aiDraftEnabled() ? "AI_DISABLED" : "AI_CONFIGURATION");
    }
    if (!await consumeLimit(`parse:${clientBucket(request)}`, 15) || !await consumeLimit("parse:shared-budget", 60)) {
      return fallback("AI limit reached for now. Using the local parser.", 429, "AI_RATE_LIMIT");
    }
    if (free) {
      trialReserved = await reserveAiTrial(account.id);
      if (!trialReserved) return trialExhausted();
    }
    const generated = await generateGeminiDraft(text, config, request.signal);
    const { ordinary, review } = partitionSensitiveDraft(generated);
    if (generated.length > 0) trialReserved = false;
    return apiJson({ source: "ai", items: ordinary, ...(review.length ? { reviewItems: review } : {}) });
  } catch (error) {
    if (error instanceof GeminiDraftError) {
      if (error.status === 429) return fallback("AI quota reached for now. Using the local parser.", 429, "AI_QUOTA");
      if (error.status === 503) return fallback("Hosted AI configuration is unavailable. Using the local parser.", 200, "AI_CONFIGURATION");
      if (error.status === 504) return fallback("AI generation timed out. Using the local parser.", 200, "AI_TIMEOUT");
      return fallback("AI could not return a usable checklist. Using the local parser.", 200, "AI_OUTPUT");
    }
    return fallback("AI service is unavailable. Using the local parser.", 200, "AI_UNAVAILABLE");
  } finally {
    if (trialReserved) await releaseAiTrial(account.id).catch(() => {});
  }
}

function trialExhausted() {
  return apiJson({ code: "AI_TRIAL_EXHAUSTED", error: "You’ve used all five included AI generations." }, 403);
}
