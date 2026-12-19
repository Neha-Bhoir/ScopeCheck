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

export function shiftCalendarMonth(month: string, offset: number): string {
  const first = new Date(month + "-01T00:00:00Z");
  first.setUTCMonth(first.getUTCMonth() + offset);
  if (first.getUTCFullYear() < 1 || first.getUTCFullYear() > 9999) return month;
  return first.toISOString().slice(0, 7);
}

export function calendarDays(month: string): (string | null)[] {
  const first = new Date(month + "-01T00:00:00Z");
  const offset = first.getUTCDay();
  const end = new Date(first);
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  return Array.from({ length: 42 }, (_, index) => {
    const day = index - offset + 1;
    return day < 1 || day > end.getUTCDate() ? null : `${month}-${String(day).padStart(2, "0")}`;
  });
}
