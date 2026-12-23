import { expect, test } from "vitest";
import { stageAt, stepTarget } from "./story-scroll";

test("scrolling into the story stops at Draft and reverses from Delivery", () => {
  expect(stepTarget(-80, 1700, 800)).toBe(0);
  expect(stepTarget(2500, -1400, 800)).toBe(2400);
  expect(stepTarget(-900, 90, 800)).toBeNull();
});
test("one wheel gesture moves only one step and releases both ends", () => {
  expect([0,800,1600,2400].map(pos=>stepTarget(pos,2000,800))).toEqual([800,1600,2400,null]);
  expect([2400,1600,800,0].map(pos=>stepTarget(pos,-1800,800))).toEqual([1600,800,0,null]);
  expect(stepTarget(0,500,0)).toBeNull();
  expect(stageAt(-40,800)).toBe(0);
  expect(stageAt(2399.7,800)).toBe(3);
});

test("two-stage sign-off stops at the report and releases to pricing", () => {
  expect(stepTarget(0, 1900, 700, 2)).toBe(700);
  expect(stepTarget(700, 120, 700, 2)).toBeNull();
  expect(stepTarget(700, -1000, 700, 2)).toBe(0);
  expect(stageAt(1600, 700, 2)).toBe(1);
  expect(stageAt(0, 0, 2)).toBe(0);
});
