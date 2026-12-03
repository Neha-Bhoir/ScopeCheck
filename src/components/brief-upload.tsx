"use client";

import { useRef, useState } from "react";
import { FileUp } from "lucide-react";
import { validateUpload } from "../lib/pro";

export function BriefUpload({ onText }: { onText: (text: string) => void }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function upload(file?: File) {
    if (!file || busy) return;
    setMessage(""); setError(""); setBusy(true);
    try {
      const extension = validateUpload(file.name, file.size);
      let text: string;
      if (extension === "pdf") {
        const response = await fetch("/api/brief", { method: "POST", headers: { "x-brief-name": "brief.pdf", "content-type": "application/pdf" }, body: file });
        const data = await response.json().catch(() => null);
        if (!response.ok || typeof data?.text !== "string") throw Error(data?.error ?? "Could not read this PDF.");
        text = data.text;
      } else text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
      if (!text.trim() || text.length > 32_000) throw Error("Choose a brief with 1–32,000 characters of text.");
      onText(text); setMessage("Text added to your notes.");
    } catch (error) { setError(error instanceof Error ? error.message : "Unable to read this document."); }
    finally { setBusy(false); if (fileInput.current) fileInput.current.value = ""; }
  }
  return <div className="pro-upload" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); void upload(event.dataTransfer.files[0]); }}>
    <input hidden ref={fileInput} type="file" accept=".txt,.md,.pdf" onChange={(event) => void upload(event.target.files?.[0])} />
    <button type="button" className="pro-button secondary" disabled={busy} onClick={() => fileInput.current?.click()}><FileUp size={16} strokeWidth={1.5} />{busy ? "Reading document…" : "Upload brief"}</button>
    <p className="pro-muted">Drop a TXT, Markdown, or PDF under 1 MB.</p>{message && <p role="status">{message}</p>}{error && <p role="alert" className="pro-error">{error}</p>}
  </div>;
}
