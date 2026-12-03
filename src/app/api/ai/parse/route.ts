import { AI_ITEM_LIMIT, AI_ITEM_TEXT_LIMIT, readDraftSuggestions } from "../../../../lib/ai-draft";
import { draftChecklist, trimChecklistText } from "../../../../lib/draftChecklist";
import { clientBucket, consumeLimit, decryptKey } from "../../../../lib/server/accounts";
import { JsonTooLarge, readBoundedJson } from "../../../../lib/server/bounded-json";
import { aiDraftEnabled, geminiConfig, generateGeminiDraft, GeminiDraftError } from "../../../../lib/server/gemini-draft";
import { generateOpenAiDraft } from "../../../../lib/server/openai-draft";
import { apiJson, getAccount, sameOrigin } from "../../../../lib/server/session";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!sameOrigin(request) || request.headers.get("content-type")?.split(";")[0] !== "application/json") return apiJson({ error: "Send the reviewed brief as JSON." }, 415);
  const account = await getAccount();
  if (!account) return apiJson({ error: "Sign in to extract a brief." }, 401);
  if (account.plan !== "pro") return apiJson({ error: "AI extraction is available on Pro. Use Quick parse on Free." }, 403);

  let text: string;
  try {
    const body = await readBoundedJson(request, 52_000);
    if (!body || typeof body !== "object" || !("text" in body) || Object.keys(body).length !== 1 || typeof body.text !== "string" || !trimChecklistText(body.text)) {
      return apiJson({ error: "Paste the requirements first." }, 400);
    }
    if (body.text.length > 8000) throw new JsonTooLarge();
    text = body.text;
  } catch (error) {
    return error instanceof JsonTooLarge ? apiJson({ error: "Use at most 8,000 characters for AI extraction." }, 413) : apiJson({ error: "Invalid brief." }, 400);
  }

  const fallback = (message = "Using local parser", status = 200) => {
    const parsed = draftChecklist(text);
    const items = parsed.filter((item) => item.text.length <= AI_ITEM_TEXT_LIMIT).slice(0, AI_ITEM_LIMIT);
    const notice = items.length === parsed.length ? message : `${message}. This preview omits long or excess items. Use Quick parse for the full draft.`;
    return apiJson({ source: "local", notice, items: readDraftSuggestions({ items }) ?? [] }, status);
  };

  try {
    const config = account.demo ? geminiConfig() : account.encryptedKey ? { key: decryptKey(account.encryptedKey), model: process.env.GEMINI_MODEL?.trim() || "gemini-3.1-flash-lite" } : null;
    if (!config || (account.demo && !aiDraftEnabled())) return fallback();
    if (!await consumeLimit(`parse:${clientBucket(request)}`, 15)
      || (account.demo && !await consumeLimit("parse:demo:shared-budget", 60))) {
      return fallback("AI limit reached for now; local parser active.", 429);
    }
    const items = account.provider === "openai" && !account.demo
      ? await generateOpenAiDraft(text, config.key, request.signal)
      : await generateGeminiDraft(text, config, request.signal);
    return apiJson({ source: "ai", items });
  } catch (error) {
    if (error instanceof GeminiDraftError && error.status === 429) return fallback("AI quota reached for now; local parser active.", 429);
    return fallback();
  }
}
