export class JsonTooLarge extends Error {}

export async function readBoundedJson(message: Request | Response, limit: number): Promise<unknown> {
  if (Number(message.headers.get("content-length")) > limit) throw new JsonTooLarge();
  const reader = message.body?.getReader();
  if (!reader) throw new SyntaxError("Missing body");

  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let text = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) throw new JsonTooLarge();
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } finally {
    void reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
