export default function guard(request: Request, context: { next: () => Promise<Response> }) {
  if (request.method === "POST") return context.next();
  return undefined;
}

export const config = {
  path: "/api/ai-draft",
  rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
