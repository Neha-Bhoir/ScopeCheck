export const day = 86_400_000;
export type Subscription = {
  trialEnd?: number;
  request?: { id: string; expires: number };
  payments?: { id: string; at: number; by: string }[];
};

export function statusAt(data: Subscription = {}, now = Date.now()) {
  const payment = data.payments?.at(-1);
  const paidEnd = payment ? payment.at + 30 * day : 0;
  const trialEnd = data.trialEnd ?? 0;
  const eligible = !payment && !trialEnd && !(data.request && data.request.expires > now);
  if (paidEnd > now) return { kind: "paid", end: paidEnd, eligible } as const;
  if (trialEnd > now) return { kind: "trial", end: trialEnd, eligible } as const;
  if (data.request && data.request.expires > now)
    return { kind: "pending", end: data.request.expires, eligible, reference: data.request.id } as const;
  return { kind: "free", ended: data.request ? "request" : payment ? "paid" : trialEnd ? "trial" : undefined, end: Math.max(trialEnd, paidEnd, data.request?.expires ?? 0), eligible } as const;
}
export type PlanStatus = ReturnType<typeof statusAt>;

export function beginTrial(data: Subscription, now: number): Subscription {
  if (!statusAt(data,now).eligible) throw Error("Trial unavailable.");
  return { trialEnd: now + 7 * day };
}
export function requestPro(data: Subscription, id: string, now: number): Subscription {
  const status = statusAt(data,now);
  if (status.kind === "pending") return data;
  if (status.kind !== "free") throw Error("Pro is already active.");
  return { ...data, request: { id, expires: now + day } };
}
export function approve(data: Subscription, id: string, by: string, now: number): Subscription {
  const status = statusAt(data,now);
  if (status.kind !== "pending" || status.reference !== id || !by.trim()) throw Error("Invalid or expired request.");
  return { trialEnd: data.trialEnd, payments: [...(data.payments ?? []), { id, at: now, by }] };
}
