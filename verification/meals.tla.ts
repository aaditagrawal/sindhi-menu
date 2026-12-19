import { findCurrentOrUpcomingMeal } from "../src/lib/date";
import { buildWeekMenu } from "../src/lib/menuFile";

let actual = "";
let expected = "";

export function lookup(tuesday: boolean, wednesday: boolean, weekend: boolean) {
  const now = new Date(weekend ? "2026-10-11T12:00:00Z" : "2026-10-05T17:00:00Z");
  const lunch = { veg: "Dal" };
  const week = buildWeekMenu(
    {
      menu: {
        Monday: { lunch },
        Tuesday: tuesday ? { lunch } : {},
        Wednesday: wednesday ? { lunch } : {},
      },
    },
    "sample",
    now,
  );
  actual = findCurrentOrUpcomingMeal(week, now)?.dateKey ?? "";
  expected = weekend ? "" : tuesday ? "2026-10-06" : wednesday ? "2026-10-07" : "";
}

export function earliestAvailable() {
  return actual === expected;
}
