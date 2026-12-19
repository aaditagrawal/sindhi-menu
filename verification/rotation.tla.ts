import { getMenuNameForOverriddenWeek, getWeekNumberFromDate } from "../src/lib/menuManager";

let actual = "";
let expected = "";

export function select(
  offset: -2 | -1 | 0 | 1 | 2 | 3 | 4,
  before: boolean,
  override: 0 | 1 | 2 | 3 | 4,
) {
  const now = new Date(Date.parse("2025-10-12T18:30:00Z") + offset * 604800000 - (before ? 1 : 0));
  const week = 2 + offset - (before ? 1 : 0);
  const menu = override || [4, 1, 2, 3][(week + 4) % 4];
  const selection = getMenuNameForOverriddenWeek(override || null, now);
  actual = `${getWeekNumberFromDate(now)}:${selection.menuName}:${selection.isOverridden}`;
  expected = `${week}:menu${menu}:${override !== 0}`;
}

export function rotationMatchesCalendar() {
  return actual === expected;
}
