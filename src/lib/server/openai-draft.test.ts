import { afterEach, expect, it, vi } from "vitest";
import { generateOpenAiDraft } from "./openai-draft";

afterEach(() => vi.unstubAllGlobals());

it("sends reviewed text only to the selected provider with non-stored structured output", async () => {
  const items = [{ text: "Add login", priority: "must-have", flags: [] }];
  const mock = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ items }) } }] }));
  vi.stubGlobal("fetch", mock);
  expect(await generateOpenAiDraft("Add login", "fixture-byk", new AbortController().signal)).toEqual(items);
  expect(mock).toHaveBeenCalledTimes(1);
  const [url, init] = mock.mock.calls[0];
  expect(url).toBe("https://api.openai.com/v1/chat/completions");
  expect(JSON.parse(String(init.body))).toMatchObject({ store: false, response_format: { type: "json_schema" } });
  expect(new Headers(init.headers).get("authorization")).toBe("Bearer fixture-byk");
});
