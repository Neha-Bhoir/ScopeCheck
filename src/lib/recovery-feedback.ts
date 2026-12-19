const day = 86_400_000;
type AttemptKind = "send" | "verify";
type RecoveryAttempts = Partial<Record<AttemptKind, number[]>>;

function recentAttempts(attempts: RecoveryAttempts | undefined, kind: AttemptKind, now: number) {
  const prior = attempts?.[kind] ?? [];
  if (prior.length >= 3 && prior.at(-1)! > now - day) return prior;
  return prior.filter((time) => time > now - day);
}

export function recordRecoveryAttempt(attempts: RecoveryAttempts | undefined, kind: AttemptKind, now: number): RecoveryAttempts {
  return { ...attempts, [kind]: [...recentAttempts(attempts, kind, now), now] };
}

export function recoveryLimitMessage(attempts: RecoveryAttempts | undefined, now: number): string | null {
  if (recentAttempts(attempts, "verify", now).length >= 3) return "Too many attempts. Try again in 24 hours.";
  if (recentAttempts(attempts, "send", now).length >= 3) return "Resend limit reached. Try again in 24 hours.";
  return null;
}
