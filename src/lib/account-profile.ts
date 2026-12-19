export type AccountProfile = {
  firstName: string;
  lastName: string;
  jobTitle: string;
  company: string;
  phone: string;
  about: string;
};

export const emptyProfile: AccountProfile = { firstName: "", lastName: "", jobTitle: "", company: "", phone: "", about: "" };
export const demoProfile: AccountProfile = {
  firstName: "Demo", lastName: "User", jobTitle: "Project Manager", company: "Example Studio",
  phone: "+1 202 555 0147", about: "Managing client projects and keeping delivery on track.",
};

function field(value: unknown, label: string, max: number, required = false, multiline = false) {
  if (value === undefined && !required) return "";
  if (typeof value !== "string") throw Error(`Enter a valid ${label}.`);
  const text = value.trim();
  if ((required && !text) || text.length > max || (multiline ? /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/ : /[\x00-\x1F\x7F]/).test(text)) {
    throw Error(`Enter a valid ${label} (up to ${max} characters).`);
  }
  return text;
}

export function validateProfile(value: unknown): AccountProfile {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw Error("Enter valid profile details.");
  const input = value as Record<string, unknown>;
  return {
    firstName: field(input.firstName, "first name", 60, true),
    lastName: field(input.lastName, "last name", 60, true),
    jobTitle: field(input.jobTitle, "job title", 80),
    company: field(input.company, "company", 100),
    phone: field(input.phone, "contact number", 32),
    about: field(input.about, "about me", 500, false, true),
  };
}

export function accountDisplayName(profile: Pick<AccountProfile, "firstName" | "lastName"> | undefined, demo = false): string {
  return demo ? "Demo User" : [profile?.firstName, profile?.lastName].filter(Boolean).join(" ") || "My account";
}

export function accountInitials(profile: Pick<AccountProfile, "firstName" | "lastName"> | undefined, email: string): string {
  const initials = [profile?.firstName, profile?.lastName].map((name) => Array.from(name ?? "")[0] ?? "").join("");
  return (initials || Array.from(email)[0] || "U").toUpperCase();
}
