import { readDraftSuggestions } from "../ai-draft";
import { readBoundedJson } from "./bounded-json";
import { draftOutputSchema, extractionInstructions, GeminiDraftError } from "./gemini-draft";

export async function generateOpenAiDraft(text: string, key: string, signal: AbortSignal) {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    cache: "no-store", redirect: "error", signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
    body: JSON.stringify({
      model: "gpt-4.1-mini", max_completion_tokens: 2400, store: false,
      messages: [{ role: "system", content: extractionInstructions }, { role: "user", content: text }],
      response_format: { type: "json_schema", json_schema: { name: "scopecheck_draft", strict: true, schema: draftOutputSchema } },
    }),
  });
  if (!response.ok) throw new GeminiDraftError(response.status, "Provider unavailable.");
  const body = await readBoundedJson(response, 64_000) as { choices?: { finish_reason?: string; message?: { content?: string } }[] };
  const choice = body?.choices?.[0];
  const items = choice?.finish_reason === "stop" && choice.message?.content && readDraftSuggestions(JSON.parse(choice.message.content));
  if (!items) throw Error("Unusable provider output.");
  return items;
}
