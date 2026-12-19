import { expect, it } from "vitest";
import { recoveryLimitMessage, recordRecoveryAttempt } from "./recovery-feedback";

it("shows a cooldown only after a third attempt and keeps resend and verification limits separate", () => {
  let attempts = recordRecoveryAttempt(undefined, "send", 1000);
  attempts = recordRecoveryAttempt(attempts, "send", 2000);
  expect(recoveryLimitMessage(attempts, 2000)).toBeNull();
  attempts = recordRecoveryAttempt(attempts, "send", 3000);
  expect(recoveryLimitMessage(attempts, 3000)).toBe("Resend limit reached. Try again in 24 hours.");
  for (let i = 0; i < 3; i++) attempts = recordRecoveryAttempt(attempts, "verify", 4000 + i);
  expect(recoveryLimitMessage(attempts, 4002)).toBe("Too many attempts. Try again in 24 hours.");
  expect(recoveryLimitMessage(attempts, 4002 + 86_400_000)).toBeNull();
});
