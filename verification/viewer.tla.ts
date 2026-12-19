import { getMenuNumberForWeek } from "../src/lib/menuManager";

// Home after storage restoration, Sunday Dec 20. Observe after successful loads settle.
const initial = 63;
let calendar = 63;
let chosen = 0;
let override = 0;
let loaded = 3;
let projected = 63;

function reload() {
  const target = getMenuNumberForWeek(override || calendar);
  if (target === loaded) return;
  loaded = target;
  projected = target === 3 ? initial : calendar;
}

export function tick() {
  if (calendar === 64) return;
  calendar = 64;
  // Only now changes; the effect doesn't depend on the calendar week.
}

export function select(menu: 3 | 4) {
  if (menu === getMenuNumberForWeek(override || calendar)) return;
  chosen = menu === getMenuNumberForWeek(calendar) ? 0 : menu;
  // WeekSelector's mount-time offset, always within one week for this pair.
  const offset = menu - getMenuNumberForWeek(initial);
  const next = offset === 0 ? 0 : initial + offset;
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
