import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { getAccount } from "../../../lib/server/session";
import Settings from "./page";
import { WorkspacePage } from "../../../components/workspace-page";

vi.mock("../../../lib/server/session", () => ({ getAccount: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }), redirect: vi.fn() }));
vi.mock("../../../components/account-controls", () => ({
  SignOut: () => null,
  UpgradeButton: () => null,
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

const demo = { id: "demo:fixture", email: "demo@example.com", demo: true, plan: "pro" } as const;
const render = async () => renderToStaticMarkup(await Settings({ searchParams: Promise.resolve({}) }));

it("prepares the mobile settings form from the workspace lookup without a second account request", async () => {
  vi.mocked(getAccount).mockResolvedValue({
    ...demo, demo: false, plan: "free", encryptedKey: "private-fixture",
    profile: { firstName: "Asha", lastName: "Roy", company: "Example Studio", phone: "", jobTitle: "", about: "" },
  });
  const workspace = await WorkspacePage({ children: null });
  const html = renderToStaticMarkup(workspace.props.mobileSettings);
  expect(html).toContain("Asha");
  expect(html).toContain("Example Studio");
  expect(html).toContain(demo.email);
  expect(html).not.toContain("private-fixture");
  expect(getAccount).toHaveBeenCalledTimes(1);
});

it("shows the managed demo status without exposing the configured key", async () => {
  vi.mocked(getAccount).mockResolvedValue(demo);
  vi.stubEnv("AI_DRAFT_ENABLED", "true");
  vi.stubEnv("GEMINI_API_KEY", "fixture-secret");
  vi.stubEnv("GEMINI_MODEL", undefined);
  const html = await render();
  expect(html).toContain("Managed demo key");
  expect(html).toContain("Active &amp; Protected on Server");
  expect(html).not.toContain("fixture-secret");
  expect(html.match(/<input[^>]*>/g)?.every((input) => input.includes('readOnly=""'))).toBe(true);
  expect(html.slice(html.indexOf('aria-labelledby="managed-demo-key"'))).not.toContain("<input");
});

it("reports unavailable AI for demo accounts without a key and hides the card for other accounts", async () => {
  vi.stubEnv("GEMINI_API_KEY", undefined);
  vi.mocked(getAccount).mockResolvedValueOnce(demo)
    .mockResolvedValueOnce({ ...demo, demo: false, plan: "free" });
  expect(await render()).toContain("Hosted AI is unavailable");
  expect(await render()).not.toContain("Managed demo key");
});
