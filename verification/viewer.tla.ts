import { formatDateKey, parseDateKey, startOfISTWeek } from "../src/lib/date";
import { buildWeekMenu, menuForMonday } from "../src/lib/menuFile";
import {
  getMenuNameForOverriddenWeek,
  getMenuNumberForWeek,
  getWeekNumberFromDate,
  getWeekOverride,
} from "../src/lib/menuManager";

// Home after storage restoration, Sunday Dec 20. Observe after successful loads settle.
const initial = 63;
let calendar = 63;
let chosen = 0;
let override = 0;
let loaded = 3;
let projected = 63;

function instant(week: number) {
  return new Date(week === initial ? "2026-12-20T18:29:30Z" : "2026-12-20T18:30:30Z");
}

function reload() {
  const now = instant(calendar);
  const { menuName } = getMenuNameForOverriddenWeek(override || null, now);
  const target = Number(menuName.slice(4));
  if (target !== loaded) {
    loaded = target;
    projected = target === 3 ? initial : calendar;
  }
  // useMenuCalendar re-dates even a cache hit. Only the six date keys matter here.
  const source = buildWeekMenu({}, menuName, instant(projected));
  const menu = menuForMonday(source.menu, formatDateKey(startOfISTWeek(now)));
  projected = getWeekNumberFromDate(parseDateKey(Object.keys(menu).sort()[0]));
}

export function tick() {
  if (calendar === 64) return;
  calendar = 64;
  reload();
}

export function select(menu: 3 | 4) {
  if (menu === getMenuNumberForWeek(override || calendar)) return;
  chosen = menu === getMenuNumberForWeek(calendar) ? 0 : menu;
  const next = getWeekOverride(menu, calendar) ?? 0;
  if (override === next) return;
  override = next;
  reload();
}

export function reset() {
  if (!override) return;
  chosen = 0;
  override = 0;
  reload();
}

export function matchesSelection() {
  return loaded === getMenuNumberForWeek(override || calendar);
}

export function honorsChoice() {
  return (override ? getMenuNumberForWeek(override) : 0) === chosen;
}

export function currentDates() {
  return projected === calendar;
}
