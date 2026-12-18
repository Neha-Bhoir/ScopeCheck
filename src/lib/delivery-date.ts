export function isDeliveryDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value + "T00:00:00Z");
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value && !value.startsWith("0000");
}

export function localDateKey(now: Date): string {
  return [String(now.getFullYear()).padStart(4, "0"), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
}

export function daysUntilDelivery(deliveryDate: string, today: string): number {
  return (Date.parse(deliveryDate + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) / 86_400_000;
}
