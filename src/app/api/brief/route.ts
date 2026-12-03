import { extractText, getResolvedPDFJS } from "unpdf";
import { validateUpload } from "../../../lib/pro";
import { apiJson, getAccount, sameOrigin } from "../../../lib/server/session";
import { clientBucket, consumeLimit } from "../../../lib/server/accounts";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return apiJson({ error: "Invalid origin." }, 403);
  const account = await getAccount();
  if (!account) return apiJson({ error: "Sign in to upload a brief." }, 401);
  if (account.plan !== "pro") return apiJson({ error: "Document upload is available on Pro." }, 403);
  try {
    if (!await consumeLimit(`brief:${clientBucket(request)}`, 15)) return apiJson({ error: "Upload limit reached. Try again later or paste text." }, 429);
    const name = request.headers.get("x-brief-name") ?? "";
    const reader = request.body?.getReader();
    if (!reader) throw Error("Choose a file first.");
    const chunks: Uint8Array[] = [];
    let length = 0;
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        length += value.length;
        validateUpload(name, length);
        chunks.push(value);
      }
    } finally { void reader.cancel().catch(() => undefined); reader.releaseLock(); }
    const extension = validateUpload(name, length);
    const bytes = Buffer.concat(chunks);
    let text: string;
    if (extension === "pdf") {
      if (bytes.subarray(0, 5).toString() !== "%PDF-") return apiJson({ error: "Choose a valid PDF." }, 400);
      const pdf = await getResolvedPDFJS();
      const task = pdf.getDocument({ data: Uint8Array.from(bytes), maxImageSize: 4_000_000, useSystemFonts: true });
      const timer = setTimeout(() => { void task.destroy().catch(() => undefined); }, 8_000);
      try {
        const document = await task.promise;
        if (document.numPages > 40) return apiJson({ error: "Choose a PDF with at most 40 pages." }, 413);
        text = (await extractText(document, { mergePages: true })).text;
      } finally { clearTimeout(timer); await task.destroy(); }
    } else text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    if (!text.trim()) return apiJson({ error: "No selectable text found. Paste the requirements instead." }, 422);
    if (text.length > 32_000) return apiJson({ error: "This brief is too long. Upload or paste a shorter section." }, 413);
    return apiJson({ text });
  } catch (error) {
    const message = error instanceof Error && /^(Choose a TXT|Choose a nonempty)/.test(error.message) ? error.message : "Could not read this document. Paste the requirements instead.";
    return apiJson({ error: message }, 400);
  }
}
