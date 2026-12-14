import { expect, it, vi } from "vitest";
import { currentAccount } from "../../../lib/server/accounts";
import { POST } from "./route";

const store = vi.hoisted(() => ({ data: undefined as unknown, cookie: "" }));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    set: (_name: string, token: string) => { store.cookie = token; },
    delete: () => { store.cookie = ""; },
  }),
}));

vi.mock("postgres", () => ({
  default: () => Object.assign((parts: TemplateStringsArray, ...params: unknown[]) => {
    const query = parts.join("?");
    if (query.includes("CREATE TABLE")) return { simple: async () => [] };
    if (query.includes("scopecheck_rate_limits")) return [{ bucket: "test" }];
    if (query.includes("INSERT INTO scopecheck_accounts")) {
      store.data = params[2];
      return [];
    }
    if (query.includes("SELECT data")) return store.data ? [{ data: store.data }] : [];
    throw Error("Unexpected query");
  }, { json: (value: unknown) => value }),
}));

function send(action: string, password = "synthetic-password") {
  return POST(new Request("https://scopecheck.example/api/account", {
    method: "POST", headers: { "content-type": "application/json", origin: "https://scopecheck.example" },
    body: JSON.stringify({ action, email: " Test@Example.com ", password }),
  }));
}

it("restores the same account after logout for JSONB objects and legacy JSON strings", async () => {
  vi.stubEnv("DATABASE_URL", "postgres://fixture.invalid/test");
  try {
    expect((await send("signup")).status).toBe(200);
    const account = await currentAccount(store.cookie);
    expect(account).toMatchObject({ id: expect.any(String), email: "test@example.com", plan: "free" });
    expect((await send("logout")).status).toBe(200);
    expect(store.cookie).toBe("");
    expect((await send("login")).status).toBe(200);
    expect(await currentAccount(store.cookie)).toEqual(account);
    await send("logout");
    store.data = JSON.stringify(store.data);
    expect((await send("signup")).status).toBe(409);
    expect((await send("login", "invalid-password")).status).toBe(400);
    expect(store.cookie).toBe("");
    expect((await send("login")).status).toBe(200);
    expect(await currentAccount(store.cookie)).toEqual(account);
  } finally {
    vi.unstubAllEnvs();
  }
});
