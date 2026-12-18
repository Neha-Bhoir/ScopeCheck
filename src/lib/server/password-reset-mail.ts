export function passwordResetConfig() {
  if (process.env.PASSWORD_RESET_ENABLED !== "true" || !process.env.DATABASE_URL) return null;
  const secret = process.env.PASSWORD_RESET_SECRET?.trim();
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.PASSWORD_RESET_FROM?.trim();
  if (!secret || secret.length < 32 || !apiKey || !from || /[\x00-\x1f\x7f]/.test(from)) return null;
  const address = from.match(/<([^<>]+)>$/)?.[1] ?? from;
  if (!/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(address)) return null;
  if (process.env.NODE_ENV === "production" && (process.env.SCOPECHECK_SESSION_SECRET?.length ?? 0) < 32) return null;
  return { secret, apiKey, from };
}

export const mailTimeout = 3000;

export async function sendPasswordResetMail(config: { apiKey: string; from: string }, email: string, message: { type: "code"; code: string } | { type: "changed" }) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(mailTimeout),
    cache: "no-store",
    redirect: "error",
    body: JSON.stringify({
      from: config.from,
      to: [email],
      subject: message.type === "code" ? "Your ScopeCheck password reset code" : "Your ScopeCheck password was changed",
      text: message.type === "code"
        ? `Your ScopeCheck password reset code is ${message.code}. It expires in 10 minutes. If you did not request this, ignore this email. Never share your code.`
        : "Your ScopeCheck password was changed. If you did not make this change, reset your password again using your registered email.",
    }),
  });
  void response.body?.cancel().catch(() => undefined);
  if (!response.ok) throw Error("Password recovery email delivery failed.");
}
