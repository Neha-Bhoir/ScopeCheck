import { expect, it, vi } from "vitest";
import { POST } from "./route";
import { getAccount } from "../../../lib/server/session";

vi.mock("../../../lib/server/accounts", () => ({ clientBucket: () => "test", consumeLimit: async () => true }));
vi.mock("../../../lib/server/session", () => ({ getAccount: vi.fn(), sameOrigin: () => true, apiJson: (body: object, status = 200) => Response.json(body, { status }) }));

it("requires Pro and rejects unsupported uploads and invalid PDFs", async () => {
  const send = (name: string, body: string) => POST(new Request("http://localhost/api/brief", { method: "POST", headers: { "x-brief-name": name }, body }));
  vi.mocked(getAccount).mockResolvedValue({ id: "demo", email: "demo@scopecheck.app", demo: true, plan: "free" });
  expect((await send("brief.md", "Add login")).status).toBe(403);
  vi.mocked(getAccount).mockResolvedValue({ id: "demo", email: "demo@scopecheck.app", demo: true, plan: "pro" });
  expect(await (await send("brief.md", "Add login")).json()).toEqual({ text: "Add login" });
  expect((await send("brief.html", "Add login")).status).toBe(400);
  expect((await send("brief.pdf", "Add login")).status).toBe(400);
});

it("extracts selectable text from a PDF without sending it to an AI provider", async () => {
  vi.mocked(getAccount).mockResolvedValue({ id: "demo", email: "demo@scopecheck.app", demo: true, plan: "pro" });
  const page = "BT /F1 12 Tf 72 720 Td (Add a sign-in page) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>", `<< /Length ${page.length} >>\nstream\n${page}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => { const start = pdf.length; pdf += `${index + 1} 0 obj\n${object}\nendobj\n`; return start; });
  const start = pdf.length;
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n `).join("\n")}\ntrailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
  const response = await POST(new Request("http://localhost/api/brief", { method: "POST", headers: { "x-brief-name": "brief.pdf" }, body: pdf }));
  expect(response.status).toBe(200);
  expect((await response.json()).text.trim()).toBe("Add a sign-in page");
});
