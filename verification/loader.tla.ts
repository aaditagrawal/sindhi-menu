import { buildWeekMenu } from "../src/lib/menuFile";
import { getMenuNameForDate } from "../src/lib/menuManager";

// src/data/weeks/index.ts: one outstanding read. Its completion may cross midnight.
let pending = false;
let name = "";
let monday = "";
let completedAt = "";
const requested = "2026-10-04T18:29:59Z";

export function request() {
  if (pending) return;
  pending = true;
  name = getMenuNameForDate(new Date(requested));
  completedAt = "";
  monday = "";
}

export function finishRead(afterMidnight: boolean) {
  if (!pending) return;
  pending = false;
  completedAt = afterMidnight ? "2026-10-04T18:30:00Z" : requested;
  monday = Object.keys(buildWeekMenu({}, name, new Date(completedAt)).menu).sort()[0];
}

export function requestedWeek() {
  return !completedAt || (name === "menu4" && monday === "2026-09-28");
}
