import { expect, it } from "vitest";
import { activationEmail } from "./activation-email";

it("prefills the registered identity and keeps special characters inside the message", () => {
  const link = new URL(activationEmail("ref-123", {
    email: "user+work@example.com",
    profile: { firstName: "नेहा", lastName: "A&B #1" },
  }));
  expect(link.pathname).toBe("nbhoir565@gmail.com");
  expect([...link.searchParams.keys()]).toEqual(["subject", "body"]);
  expect(link.searchParams.get("subject")).toContain("ref-123");
  expect(link.searchParams.get("body")).toContain("Name: नेहा A&B #1\r\nRegistered email: user+work@example.com\r\nRequest ID: ref-123");
});

it("omits the name for older accounts without a profile", () => {
  const body = new URL(activationEmail("ref", { email: "old@example.com" })).searchParams.get("body");
  expect(body).not.toContain("Name:");
  expect(body).toContain("Registered email: old@example.com");
});
