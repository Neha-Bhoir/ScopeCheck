import { AI_INPUT_LIMIT } from "../../../lib/ai-draft";
import { trimChecklistText } from "../../../lib/draftChecklist";
import { JsonTooLarge, readBoundedJson } from "../../../lib/server/bounded-json";
import { aiDraftEnabled, geminiConfig, GeminiDraftError, generateGeminiDraft } from "../../../lib/server/gemini-draft";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(body: object, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export function GET() {
  return json({ enabled: aiDraftEnabled() });
}

export async function POST(request: Request) {
  if (!aiDraftEnabled()) return json({ error: "AI drafting is disabled. Use Generate checklist locally." }, 404);
  const config = geminiConfig();
  if (!config) return json({ error: "Ask your administrator to set GEMINI_API_KEY and a valid GEMINI_MODEL, or use Generate checklist locally." }, 503);
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return json({ error: "Send the reviewed text as JSON." }, 415);
  }
  try {
    const body = await readBoundedJson(request, 40_000);
    const text = body && typeof body === "object" && "text" in body ? body.text : undefined;
    if (typeof text !== "string" || Object.keys(body as object).length !== 1 || !trimChecklistText(text)) {
      return json({ error: "Enter some non-sensitive requirements text to send to Gemini." }, 400);
    }
    if (text.length > AI_INPUT_LIMIT) throw new JsonTooLarge();
    return json({ items: await generateGeminiDraft(text, config, request.signal) });
  } catch (error) {
    if (error instanceof GeminiDraftError) return json({ error: error.message }, error.status);
    if (error instanceof JsonTooLarge) return json({ error: `Send at most ${AI_INPUT_LIMIT} characters, or use Generate checklist locally.` }, 413);
    return json({ error: "The request was invalid. Review the text and try again." }, 400);
  }
}
