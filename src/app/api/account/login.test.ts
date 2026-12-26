import { expect, it, vi } from "vitest";
import { currentAccount } from "../../../lib/server/accounts";
import { POST } from "./route";

const store = vi.hoisted(() => ({ data: undefined as unknown, cookie: "", trialDeleted: false }));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => store.cookie ? { value: store.cookie } : undefined,
    set: (_name: string, token: string) => { store.cookie = token; },
    delete: () => { store.cookie = ""; },
  }),
}));

vi.mock("postgres", () => ({
  default: () => {
    const queryFn = (parts: TemplateStringsArray, ...params: unknown[]) => {
    const query = parts.join("?");
    if (query.includes("pg_advisory_xact_lock") || query.includes("INSERT INTO sc_migrations") || query.includes("SELECT singleton FROM sc_owner")) return [];
    if (query.includes("CREATE TABLE")) return { simple: async () => [] };
    if (query.includes("scopecheck_rate_limits")) return [{ bucket: "test" }];
    if (query.includes("INSERT INTO scopecheck_accounts")) {
      store.data = params[2];
      return [];
    }
    if (query.includes("SELECT data")) return store.data ? [{ data: store.data }] : [];
    if (query.includes("UPDATE scopecheck_accounts")) { store.data = params[0]; return [{ id: params[1] }]; }
    if (query.includes("DELETE FROM scopecheck_accounts")) { store.data = undefined; return [{ id: params[0] }]; }
    if (query.includes("DELETE FROM scopecheck_ai_trials")) { store.trialDeleted = true; return []; }
    throw Error("Unexpected query");
    };
    return Object.assign(queryFn, { json: (value: unknown) => value, begin: async (run: (transaction: typeof queryFn) => unknown) => run(queryFn) });
  },
}));

function send(action: string, password = "synthetic-password") {
  return POST(new Request("https://scopecheck.example/api/account", {
    method: "POST", headers: { "content-type": "application/json", origin: "https://scopecheck.example" },
    body: JSON.stringify({ action, email: " Test@Example.com ", password, ...(action === "signup" ? { firstName: "Test", lastName: "User" } : {}) }),
  }));
}

function accountAction(body: Record<string, unknown>) {
  return POST(new Request("https://scopecheck.example/api/account", {
    method: "POST", headers: { "content-type": "application/json", origin: "https://scopecheck.example" },
    body: JSON.stringify(body),
  }));
}

it("restores the same account after logout for JSONB objects and legacy JSON strings", async () => {
  vi.stubEnv("DATABASE_URL", "postgres://fixture.invalid/test");
  try {
    expect((await send("signup")).status).toBe(200);
    const account = await currentAccount(store.cookie);
    expect(account).toMatchObject({ id: expect.any(String), email: "test@example.com", plan: "free", profile: { firstName: "Test", lastName: "User" } });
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
    const token = store.cookie;
    expect((await accountAction({ action: "profile", profile: { firstName: "Updated", lastName: "User" } })).status).toBe(200);
    expect(await currentAccount(store.cookie)).toMatchObject({ profile: { firstName: "Updated" } });
    expect((await accountAction({ action: "delete-account", confirmation: "DELETE", password: "synthetic-password" })).status).toBe(200);
    expect(store.trialDeleted).toBe(true);
    expect(store.cookie).toBe("");
    expect(await currentAccount(token)).toBeNull();
  } finally {
    vi.unstubAllEnvs();
  }
});
