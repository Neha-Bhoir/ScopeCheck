import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { AccountForm } from "./account-controls";
import { AccountProfileForm } from "./account-profile-form";
import { WorkspaceAccountMenu } from "./workspace-account-menu";
import { validateProfile } from "../lib/account-profile";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }) }));

it("asks for names only during signup", () => {
  const signup = renderToStaticMarkup(createElement(AccountForm, { mode: "signup", onExistingAccount: () => {} }));
  expect(signup).toContain('name="firstName"');
  expect(signup).toContain('name="lastName"');
  const login = renderToStaticMarkup(createElement(AccountForm, { mode: "login", onExistingAccount: () => {} }));
  expect(login).not.toContain('name="firstName"');
});

it("shows an account navigation menu and protects demo profile settings", () => {
  const profile = validateProfile({ firstName: "Test", lastName: "User" });
  const account = { email: "fixture@example.test", profile, demo: false };
  const menu = renderToStaticMarkup(createElement(WorkspaceAccountMenu, { ...account, localDemo: false }));
  expect(menu).toContain("Test User");
  expect(menu).toContain('href="/settings"');
  expect(menu).not.toContain('href="/profile"');
  const real = renderToStaticMarkup(createElement(AccountProfileForm, { ...account, accountId: "fixture" }));
  expect(real).toContain("Save changes");
  expect(real).toContain("Delete account permanently");
  expect(real).toContain("Change password");
  expect(real).toContain("Forgot password?");
  const demo = renderToStaticMarkup(createElement(AccountProfileForm, { ...account, demo: true, accountId: "demo:fixture" }));
  expect(demo).not.toContain("Delete account permanently");
  expect(demo).toContain("Save changes");
  expect(demo).toContain("Change password");
  expect(demo).toContain("Forgot password?");
  expect(demo).toContain("Delete account");
  expect(demo).toContain('value="Demo"');
  expect(demo).toContain('value="User"');
  expect(demo).toContain("Contact number (optional)");
  expect(demo).toContain('readOnly=""');
  expect(demo).toContain("Demo account. These details can’t be changed.");
});
