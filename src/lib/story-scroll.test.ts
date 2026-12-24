import { expect, test } from "vitest";
import { stageAt, stepTarget, dragPosition, swipeEnd, panelShift } from "./story-scroll";

test("panels follow the drag and settle at every stage without moving outside the track", () => {
  for (const offset of [-10, 0, 800, 1600, 2400, 2500]) expect(panelShift(offset,800,4)).toBe(0);
  expect(panelShift(100,800,4)).toBeLessThan(0);
  expect(panelShift(700,800,4)).toBeGreaterThan(0);
  expect(panelShift(100,0,4)).toBe(0);
  expect(panelShift(900,800,2)).toBe(0);
});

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

const stories = [
  {top: 800, stride: 800, count: 4},
  {top: 4000, stride: 800, count: 4},
  {top: 8000, stride: 800, count: 2},
];

test("short swipes and hard flicks move one stage in either direction", () => {
  for (const delta of [36, 180, 1500, 9500]) {
    expect(swipeEnd(stories, 800, delta)).toBe(1600);
    expect(swipeEnd(stories, 1600, -delta)).toBe(800);
    expect(swipeEnd(stories, 4000, delta)).toBe(4800);
    expect(swipeEnd(stories, 8000, delta)).toBe(8800);
  }
  expect(swipeEnd(stories, 800, 7)).toBe(800);
  expect(swipeEnd(stories, 1600, -9)).toBe(1600);
});

test("finger drag follows the touch without passing the next stop", () => {
  expect(dragPosition(stories, 100, 130)).toBe(230);
  expect(dragPosition(stories, 100, 2000)).toBe(800);
  expect(dragPosition(stories, 800, 2000)).toBe(1600);
  expect(dragPosition(stories, 4800, -2000)).toBe(4000);
});

test("momentum stops at section entry and releases beyond its final stage", () => {
  expect(swipeEnd(stories, 0, 410, 2400)).toBe(800);
  expect(swipeEnd(stories, 3200, 120, 3000)).toBe(4000);
  expect(swipeEnd(stories, 4000, -130, -3000)).toBe(3200);
  expect(swipeEnd(stories, 8800, 100, 200)).toBe(9100);
  expect(swipeEnd(stories, 10500, -9000)).toBe(8800);
  expect(swipeEnd(stories, 6400, 110, 170)).toBe(6680);
  expect(swipeEnd(stories, 800.4, 42)).toBe(1600);
  expect(swipeEnd(stories, 794, 42)).toBe(1600);
  expect(swipeEnd(stories, 825, -42)).toBeLessThan(800);
});
