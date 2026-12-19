import { expect, it } from "vitest";
import { calendarDays, shiftCalendarMonth, daysUntilDelivery, isDeliveryDate, localDateKey } from "./delivery-date";
import { applyProjectAction, createProject } from "./projects";
import { loadProjects, saveProjects, type ProjectStorage } from "./storage";
import { exportMarkdown } from "./export";

it("validates dates, preserves old projects, and supports clearing the optional date", () => {
  expect(isDeliveryDate("2028-02-29")).toBe(true);
  for (const invalid of ["2027-02-29", "2026-13-01", "2026-04-31", "2026-1-01", "0000-01-01", ""]) expect(isDeliveryDate(invalid)).toBe(false);
  const project = createProject("Website", "Build login");
  expect(project.deliveryDate).toBeUndefined();
  const withDate = applyProjectAction(project, { type: "set-delivery-date", date: "2028-02-29" });
  expect(withDate.deliveryDate).toBe("2028-02-29");
  expect(applyProjectAction(withDate, { type: "set-delivery-date", date: null }).deliveryDate).toBeUndefined();
  expect(() => applyProjectAction(project, { type: "set-delivery-date", date: "2026-02-30" })).toThrow(/date/i);
  const wrapped = applyProjectAction(applyProjectAction(withDate, { type: "lock" }), { type: "wrap-up", at: "2028-02-28T10:00:00Z" });
  expect(exportMarkdown(wrapped)).toContain("Delivery date 2028-02-29");
  expect(() => applyProjectAction(wrapped, { type: "set-delivery-date", date: null })).toThrow(/wrapped/i);
  const values = new Map<string, string>();
  const storage: ProjectStorage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value); } };
  expect(saveProjects({ projects: [project, { ...withDate, id: "dated" }], samplesLoaded: true }, storage)).toBe(true);
  expect(loadProjects(storage)).toMatchObject({ ok: true, data: { projects: [project, { deliveryDate: "2028-02-29" }] } });
});

it("uses local calendar days independent of hour and DST boundaries", () => {
  expect(localDateKey(new Date(2026, 11, 18, 23, 59))).toBe("2026-12-18");
  expect(daysUntilDelivery("2026-12-20", "2026-12-18")).toBe(2);
  expect(daysUntilDelivery("2026-12-17", "2026-12-18")).toBe(-1);
});

it("lays out leap years and handles month navigation across year boundaries", () => {
  const days = calendarDays("2028-02");
  expect(days).toHaveLength(42);
  expect(days.slice(0, 4)).toEqual([null, null, "2028-02-01", "2028-02-02"]);
  expect(days.filter(Boolean)).toHaveLength(29);
  expect(calendarDays("2027-02").filter(Boolean)).toHaveLength(28);
  expect(shiftCalendarMonth("2026-12", 1)).toBe("2027-01");
  expect(shiftCalendarMonth("2026-01", -1)).toBe("2025-12");
  expect(shiftCalendarMonth("0001-01", -1)).toBe("0001-01");
  expect(shiftCalendarMonth("9999-12", 1)).toBe("9999-12");
});
