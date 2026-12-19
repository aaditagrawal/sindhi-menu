// MenuViewer, week 63, /week/3/. Reset restores the static document and
// aborts the outstanding request. An aborted callback cannot publish a result.
let selected = 3;
let shown = 3;
let pending = false;
let failed = false;
let canRetry = false;

export function chooseFour() {
  if (selected === 4) return;
  selected = 4;
  pending = true;
}

export function reset() {
  if (selected === 3) return;
  selected = 3;
  shown = 3;
  pending = false;
  failed = false;
  canRetry = false;
}

export function finish(ok: boolean) {
  if (!pending) return;
  pending = false;
  if (ok) shown = 4;
  else failed = true; // The catch block logs the failure without changing the view.
}

export function retry() {
  if (!canRetry) return;
  canRetry = false;
  failed = false;
  pending = true;
}

export function failureOffersRetry() {
  return !failed || canRetry;
}

export function dishesMatchLabel() {
  return pending || failed ? shown === 0 : shown === selected;
}
