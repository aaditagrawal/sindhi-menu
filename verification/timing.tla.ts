import { findCurrentOrUpcomingMeal, pickHighlightMealForDay } from "../src/lib/date";
import { buildWeekMenu } from "../src/lib/menuFile";

let correct = true;

export function at(
  minute: 0 | 689 | 690 | 855 | 856 | 1139 | 1140 | 1290 | 1291 | 1439,
  lunch: boolean,
  dinner: boolean,
) {
  const now = new Date(Date.parse("2026-10-04T18:30:00Z") + minute * 60000);
  const meal = { veg: "Dal" };
  const Monday = { lunch: lunch ? meal : undefined, dinner: dinner ? meal : undefined };
  const week = buildWeekMenu({ menu: { Monday, Tuesday: { dinner: meal } } }, "sample", now);
  const pointer = findCurrentOrUpcomingMeal(week, now);
  const highlight = pickHighlightMealForDay(week, "2026-10-05", now);
  const today = lunch && minute <= 855 ? "lunch" : dinner && minute <= 1290 ? "dinner" : null;
  const live = today === "lunch" ? minute >= 690 : today === "dinner" && minute >= 1140;
  correct =
    pointer?.dateKey === (today ? "2026-10-05" : "2026-10-06") &&
    pointer.mealKey === (today ?? "dinner") &&
    pointer.isOngoing === live &&
    highlight?.mealKey === (today ?? (dinner ? "dinner" : lunch ? "lunch" : undefined)) &&
    Boolean(highlight?.isPrimaryUpcoming) === Boolean(today);
}

export function timingAndHighlightAgree() {
  return correct;
}
