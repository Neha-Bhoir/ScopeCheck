import { notificationReadKey } from "./notifications";
import { STORAGE_KEY } from "./storage";

export function clearLocalAccountData(storage: Pick<Storage, "removeItem">, accountId: string): boolean {
  let complete = true;
  for (const key of [`${accountId}:${STORAGE_KEY}`, notificationReadKey(accountId)]) {
    try { storage.removeItem(key); } catch { complete = false; }
  }
  return complete;
}

export function accountDeletionSignalKey(accountId: string) {
  return `${accountId}:scopecheck:account-deleted`;
}

export function notifyAccountDeleted(storage: Pick<Storage, "setItem" | "removeItem">, accountId: string) {
  const key = accountDeletionSignalKey(accountId);
  try {
    storage.setItem(key, "1");
    storage.removeItem(key);
  } catch { /* The server session is invalid even when browser events are unavailable. */ }
}

const recoveryEmailKey = "scopecheck:recovered-email";

export function rememberRecoveryEmail(storage: Pick<Storage, "setItem">, email: string) {
  try { storage.setItem(recoveryEmailKey, email.trim().toLowerCase()); }
  catch { /* Sign-in still works when storage is unavailable. */ }
}

export function takeRecoveryEmail(storage: Pick<Storage, "getItem" | "removeItem">): string | null {
  try {
    const email = storage.getItem(recoveryEmailKey);
    storage.removeItem(recoveryEmailKey);
    return email;
  } catch { return null; }
}
