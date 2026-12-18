import { expect, it } from "vitest";
import { accountDisplayName, accountInitials, validateProfile } from "./account-profile";

it("validates required names and optional profile fields including Unicode", () => {
  expect(validateProfile({ firstName: "  नेहा ", lastName: "Bhoir", about: "One\nTwo" })).toEqual({
    firstName: "नेहा", lastName: "Bhoir", jobTitle: "", company: "", about: "One\nTwo",
  });
  expect(() => validateProfile({ firstName: "", lastName: "Test" })).toThrow(/first name/);
  expect(() => validateProfile({ firstName: "Test", lastName: "x".repeat(61) })).toThrow(/last name/);
  expect(() => validateProfile({ firstName: "Test", lastName: "User", about: "x".repeat(501) })).toThrow(/about me/);
  expect(() => validateProfile({ firstName: "Test\nUser", lastName: "User" })).toThrow(/first name/);
});

it("supports legacy names and account initials without storing extra login data", () => {
  expect(accountDisplayName(undefined)).toBe("My account");
  expect(accountInitials(undefined, "fixture@example.test")).toBe("F");
  expect(accountInitials({ firstName: "Neha", lastName: "Bhoir" }, "fixture@example.test")).toBe("NB");
});
