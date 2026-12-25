import { expect, it, vi } from "vitest";
import { currentAccount, updateSubscription, consumeLimit } from "../../../lib/server/accounts";
import { POST } from "./route";

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: "token" }) }) }));
vi.mock("../../../lib/server/accounts", () => ({
  currentAccount: vi.fn(), updateSubscription: vi.fn(), consumeLimit: vi.fn(), sessionCookie: "test",
}));

const account = { id: "user", email: "user@example.com", demo: false, plan: "free" } as const;
function post(body: object, origin = "https://scopecheck.example") {
  return POST(new Request("https://scopecheck.example/api/account", {
    method: "POST", headers: { origin, "Content-Type": "application/json" }, body: JSON.stringify(body),
  }));
}

it("blocks demo, anonymous, cross-origin and client-supplied grants", async () => {
  vi.mocked(updateSubscription).mockClear();
  const body = { action: "start-trial" };
  vi.mocked(currentAccount).mockResolvedValueOnce(null).mockResolvedValueOnce({ ...account, demo: true }).mockResolvedValue(account);
  for (const input of [body, body, { action: "request-pro", paid: true }, { action: "upgrade" }])
    expect((await post(input)).status).toBe(403);
  expect((await post(body, "https://other.example")).status).toBe(403);
  expect(updateSubscription).not.toHaveBeenCalled();
});

it("limits authenticated requests and sends only the action and server account to storage", async () => {
  vi.mocked(currentAccount).mockResolvedValue(account);
  vi.mocked(consumeLimit).mockResolvedValueOnce(false).mockResolvedValue(true);
  const body = { action: "request-pro" };
  expect((await post(body)).status).toBe(429);
  vi.mocked(updateSubscription).mockResolvedValue({kind:"pending", eligible:false, reference:"ref", end:123});
  expect((await post(body)).status).toBe(200);
  expect(updateSubscription).toHaveBeenCalledWith(account, "request-pro");
});
