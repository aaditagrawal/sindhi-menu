import { getMenuNameForWeek, getMenuStatus } from "../src/lib/menuManager";
import { buildWeekMenu } from "../src/lib/menuFile";

// MenuViewer, week 63, /week/3/. Reset restores the static document and
// aborts the outstanding request. An aborted callback cannot publish a result.
let selected = 3;
let shown = 3;
let pending = false;
let failed = false;
let canRetry = false;

function render(result: number | null) {
  const status = getMenuStatus(
    getMenuNameForWeek(selected),
    result === null
      ? null
      : {
          menuName: getMenuNameForWeek(result),
          week: failed ? null : buildWeekMenu({}, "sample", new Date("2026-12-20T18:29:30Z")),
        },
  );
  shown = status === "ready" && result !== null ? result : 0;
  canRetry = status === "error";
}

export function chooseFour() {
  if (selected === 4) return;
  selected = 4;
  pending = true;
  render(3);
}

export function reset() {
  if (selected === 3) return;
  selected = 3;
  pending = false;
  failed = false;
  render(3);
}

export function finish(ok: boolean) {
  if (!pending) return;
  pending = false;
  failed = !ok;
  render(4);
}

export function retry() {
  if (!canRetry) return;
  failed = false;
  pending = true;
  render(null);
}

export function failureOffersRetry() {
  return !failed || canRetry;
}

export function dishesMatchLabel() {
  return pending || failed ? shown === 0 : shown === selected;
}
