import { apiJson } from "../../../lib/server/session";

export function GET() { return apiJson({ enabled: false }); }

export function POST() {
  return apiJson({ error: "Use AI extraction from a signed-in Pro workspace." }, 410);
}
