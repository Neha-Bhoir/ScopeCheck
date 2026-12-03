import { expect, it } from "vitest";
import { GET, POST } from "./route";

it("keeps the legacy AI route closed even when the managed Gemini service is enabled", async () => {
  expect(await GET().json()).toEqual({ enabled: false });
  expect(POST().status).toBe(410);
});
