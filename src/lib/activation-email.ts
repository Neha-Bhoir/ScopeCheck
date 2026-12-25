import type { AccountProfile } from "./account-profile";

export type ActivationContact = {
  email: string;
  profile?: Pick<AccountProfile, "firstName" | "lastName">;
};

export function activationEmail(reference: string, { email, profile }: ActivationContact) {
  const name = [profile?.firstName, profile?.lastName].filter(Boolean).join(" ").trim();
  const subject = "ScopeCheck Pro activation · " + reference;
  const body = [
    "Hello, please activate ScopeCheck Pro (₹99 for 30 days) after verifying my payment.",
    "",
    ...(name ? ["Name: " + name] : []),
    "Registered email: " + email,
    "Request ID: " + reference,
  ].join("\r\n");
  return "mailto:nbhoir565@gmail.com?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
}
