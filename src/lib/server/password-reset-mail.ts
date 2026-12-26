type MailConfig = { provider: "resend" | "brevo"; apiKey: string; from: string };

export function passwordResetConfig(): (MailConfig & { secret: string }) | null {
  if (process.env.PASSWORD_RESET_ENABLED !== "true" || !process.env.DATABASE_URL) return null;
  const secret = process.env.PASSWORD_RESET_SECRET?.trim();
  const config = transactionalConfig();
  return config && secret && secret.length >= 32 ? { ...config, secret } : null;
}

export function transactionalConfig(): MailConfig | null {
  const provider = process.env.PASSWORD_RESET_PROVIDER ?? "resend";
  if (provider !== "resend" && provider !== "brevo") return null;
  const apiKey = (provider === "brevo" ? process.env.BREVO_API_KEY : process.env.RESEND_API_KEY)?.trim();
  const from = process.env.PASSWORD_RESET_FROM?.trim();
  if (!apiKey || !from || /[\x00-\x1f\x7f]/.test(from)) return null;
  const address = from.match(/<([^<>]+)>$/)?.[1] ?? from;
  if (!/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(address)) return null;
  if (process.env.NODE_ENV === "production" && (process.env.SCOPECHECK_SESSION_SECRET?.length ?? 0) < 32) return null;
  return { provider, apiKey, from: provider === "brevo" ? address : from };
}

export const mailTimeout = 3000;

export async function sendPasswordResetMail(config: MailConfig, email: string, message: { type: "code"; code: string } | { type: "changed" }) {
  const subject = message.type === "code" ? "Your ScopeCheck password reset code" : "Your ScopeCheck password was changed";
  const text = message.type === "code"
    ? `Your ScopeCheck password reset code is ${message.code}. It expires in 10 minutes. If you did not request this, ignore this email. Never share your code.`
    : "Your ScopeCheck password was changed. If you did not make this change, reset your password again using your registered email.";
  return sendTransactionalMail(config, email, subject, text, "Password recovery");
}

export async function sendTransactionalMail(config: MailConfig, email: string, subject: string, text: string, purpose = "Account") {
  const brevo = config.provider === "brevo";
  const response = await fetch(brevo ? "https://api.brevo.com/v3/smtp/email" : "https://api.resend.com/emails", {
    method: "POST",
    headers: brevo ? { "api-key": config.apiKey, "Content-Type": "application/json" }
      : { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(mailTimeout),
    cache: "no-store",
    redirect: "error",
    body: JSON.stringify(brevo
      ? { sender: { name: "ScopeCheck", email: config.from }, to: [{ email }], subject, textContent: text }
      : { from: config.from, to: [email], subject, text }),
  }).catch(() => {
    console.warn(purpose + " email transport failed", { provider: config.provider });
    throw Error(purpose + " email delivery failed.");
  });
  void response.body?.cancel().catch(() => undefined);
  if (!response.ok) {
    console.warn(purpose + " email rejected by provider", { provider: config.provider, status: response.status });
    throw Error(purpose + " email delivery failed.");
  }
}
