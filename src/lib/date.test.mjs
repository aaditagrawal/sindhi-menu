import { test } from "node:test";
import assert from "node:assert/strict";
import { setSystemTime } from "bun:test";
import {
  findCurrentOrUpcomingMeal,
  formatDateKey,
  getISTNow,
  getTimeOfDayMinutes,
} from "./date.ts";
import { getWeekNumberFromDate } from "./menuManager.ts";
import { getWeekMenu, loadMenuForDate } from "../data/weeks/index.ts";
import { buildWeekMenu, menuForMonday } from "./menuFile.ts";
import menu1 from "../../public/menu1.json";
import menu2 from "../../public/menu2.json";
import menu4 from "../../public/menu4.json";

test("IST midnight and Monday roll over once for a real instant", () => {
  const sunday = new Date("2026-10-04T15:00:00Z");
  const monday = new Date("2026-10-04T18:30:00Z");
  assert.equal(formatDateKey(sunday), "2026-10-04");
  assert.equal(getTimeOfDayMinutes(sunday), 20 * 60 + 30);
  assert.equal(getWeekNumberFromDate(sunday), 52);
  assert.equal(formatDateKey(monday), "2026-10-05");
  assert.equal(getTimeOfDayMinutes(monday), 0);
  assert.equal(getWeekNumberFromDate(monday), 53);
  const before = Date.now();
  const current = getISTNow().getTime();
  assert.ok(current >= before && current <= Date.now());
});
test("selected full-week rotation loads its own menu", async () => {
  assert.deepEqual(await getWeekMenu("1"), buildWeekMenu(menu1, "menu1"));
  assert.deepEqual(await getWeekMenu("2"), buildWeekMenu(menu2, "menu2"));
  assert.notDeepEqual(await getWeekMenu("1"), await getWeekMenu("2"));
});

test("an empty Tuesday does not hide Wednesday's first meal", () => {
  const now = new Date("2026-10-05T17:00:00Z");
  const lunch = { veg: "Dal" };
  const week = buildWeekMenu({ menu: { Monday: { lunch }, Wednesday: { lunch } } }, "test", now);
  assert.deepEqual(findCurrentOrUpcomingMeal(week, now), {
    dateKey: "2026-10-07",
    mealKey: "lunch",
    isOngoing: false,
  });
});

test("the end of the menu never wraps to a past meal", () => {
  const sunday = new Date("2026-10-11T12:00:00Z");
  const week = buildWeekMenu(menu1, "menu1", sunday);
  assert.equal(findCurrentOrUpcomingMeal(week, sunday), null);
});

test("a file read across IST midnight keeps the requested rotation and dates together", async () => {
  const sunday = new Date("2026-10-04T18:29:59Z");
  const monday = new Date("2026-10-04T18:30:00Z");
  try {
    setSystemTime(sunday);
    const pending = loadMenuForDate();
    setSystemTime(monday);
    const week = await pending;
    assert.equal(Object.keys(week.menu).sort()[0], "2026-09-28");
    assert.deepEqual(week, buildWeekMenu(menu4, "menu4", sunday));
    assert.deepEqual(await loadMenuForDate(sunday), week);
    assert.deepEqual(await loadMenuForDate(monday), buildWeekMenu(menu1, "menu1", monday));
  } finally {
    setSystemTime();
  }
});

test("moving a cached rotation across New Year keeps every dish on its weekday", () => {
  const original = buildWeekMenu(menu2, "menu2", new Date("2026-12-21T00:00:00Z"));
  const updated = menuForMonday(original.menu, "2026-12-28");
  assert.deepEqual(updated, buildWeekMenu(menu2, "menu2", new Date("2027-01-01T00:00:00Z")).menu);
  assert.equal(original.menu["2026-12-26"].displayDate, "Dec 26");
  assert.equal(updated["2027-01-02"].displayDate, "Jan 2");
});
