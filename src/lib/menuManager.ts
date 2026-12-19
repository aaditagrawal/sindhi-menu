import type { WeekMenu } from "./types";

/**
 * Menu Manager: Handles rotation of 4 menus in a cyclical pattern (1 -> 2 -> 3 -> 4 -> 1)
 *
 * Reference Point: As of Oct 16, 2025, Sindhi Mess is on Week 2.
 * This means:
 * - Week 1 would use menu1
 * - Week 2 (current) uses menu2
 * - Week 3 uses menu3
 * - Week 4 uses menu4
 * - Week 5 uses menu1
 * - And the cycle repeats...
 */

/** The rotation, in order. `MENU_NAMES[n - 1]` is the document backing menu number `n`. */
const MENU_NAMES = ["menu1", "menu2", "menu3", "menu4"] as const;

export type MenuName = (typeof MENU_NAMES)[number];

export interface MenuSelection {
  menuName: MenuName;
  weekNumber: number;
  isOverridden: boolean;
}

export interface MenuResult {
  menuName: MenuName;
  week: WeekMenu | null;
}

/** Never display another rotation's dishes or error under the selected label. */
export function getMenuStatus(selected: MenuName, result: MenuResult | null) {
  if (result?.menuName !== selected) return "loading";
  return result.week ? "ready" : "error";
}

// October 16, 2025 is the reference point for Week 2
const REFERENCE_DATE = new Date("2025-10-13"); // Monday of Week 2
const REFERENCE_WEEK_NUMBER = 2;

/**
 * Calculate which week number we're in based on a reference date
 */
export function getWeekNumberFromDate(date: Date): number {
  const local = new Date(date.getTime() + 330 * 60_000);
  const daysSinceMonday = (local.getUTCDay() + 6) % 7;
  const monday = new Date(
    Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - daysSinceMonday),
  );

  // Calculate number of weeks since reference
  const timeDiff = monday.getTime() - REFERENCE_DATE.getTime();
  const weeksDiff = Math.round(timeDiff / (7 * 24 * 60 * 60 * 1000));
  const currentWeekNumber = REFERENCE_WEEK_NUMBER + weeksDiff;

  return currentWeekNumber;
}

/**
 * Get the menu number (1-4) for a given week number
 * Week 2 maps to menu2
 */
export function getMenuNumberForWeek(weekNumber: number): number {
  // Week 1 -> menu1, Week 2 -> menu2, Week 3 -> menu3, Week 4 -> menu4, Week 5 -> menu1...
  // Formula: ((weekNumber - 1) % 4) + 1
  const offset = (((weekNumber - 1) % 4) + 4) % 4;
  return offset + 1;
}

/** Keep the nearest matching week, or resume automatic rotation for this week's menu. */
export function getWeekOverride(menuNumber: number, calendarWeek: number): number | null {
  let offset = menuNumber - getMenuNumberForWeek(calendarWeek);
  if (offset < -2) offset += 4;
  if (offset > 2) offset -= 4;
  return offset === 0 ? null : calendarWeek + offset;
}

/**
 * Get the menu name for a given week number
 */
export function getMenuNameForWeek(weekNumber: number): MenuName {
  return MENU_NAMES[getMenuNumberForWeek(weekNumber) - 1];
}

/**
 * Get the menu name for a given date
 */
export function getMenuNameForDate(date: Date): MenuName {
  const weekNumber = getWeekNumberFromDate(date);
  return getMenuNameForWeek(weekNumber);
}

/**
 * Override the current week (for user preference)
 */
export function getMenuNameForOverriddenWeek(
  userOverrideWeekNumber: number | null,
  currentDate: Date = new Date(),
): MenuSelection {
  if (userOverrideWeekNumber !== null) {
    return {
      menuName: getMenuNameForWeek(userOverrideWeekNumber),
      weekNumber: userOverrideWeekNumber,
      isOverridden: true,
    };
  }

  const weekNumber = getWeekNumberFromDate(currentDate);
  return {
    menuName: getMenuNameForWeek(weekNumber),
    weekNumber,
    isOverridden: false,
  };
}
