import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { PasswordResetForm } from "./password-reset-form";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));

it("shows the first recovery step when configured and an honest unavailable state otherwise", () => {
  const enabled = renderToStaticMarkup(createElement(PasswordResetForm, { enabled: true }));
  expect(enabled).toContain("Send code");
  expect(enabled).toContain('type="email"');
  expect(enabled).toContain('aria-current="step"');
  expect(enabled).toContain("3 attempts allowed.");
  expect(enabled).not.toContain("24 hours");
  const disabled = renderToStaticMarkup(createElement(PasswordResetForm, { enabled: false }));
  expect(disabled).toContain("Email password recovery is currently unavailable");
  expect(disabled).not.toContain("Send code");
});
