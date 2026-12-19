# Menu verification

TLA-ts reported **10 counterexamples to 7 of 9 safety invariants** on the original app. All six searches now finish with empty queues and no violations. Several paths hit the same bug. These are bounded results, not a proof of the whole app.

## Reproduce both runs

From the PR checkout, `git worktree add --detach ../menu-before ab9feda620208958fc67350683a60d945d81ac91` creates the failing version. It has the models and regression tests but the application code from `2e8994d`. Run these commands separately in that directory and at the PR head (tested with Node 26.15.1 and Bun 1.4.4):

```sh
bun install --frozen-lockfile
npx -y tla@0.0.22 'verification/*.tla.ts' -noTE -continue -strictThrows -frame
bun test src/lib/date.test.mjs
bun run build
```

For the browser tests, serve each build separately with `python3 -m http.server 4100 --bind 127.0.0.1 --directory out`. In another terminal in the same checkout, run `node --test verification/rollover.mjs` with `CHROME` set to a Chromium executable, or install the default browser first with `bunx playwright-core install chromium`.

| Check                                 | Before             | After                                         |
| ------------------------------------- | ------------------ | --------------------------------------------- |
| TLA-ts (generated / distinct / depth) | exit 12            | exit 0                                        |
| [Fetch](fetch.tla.ts)                 | 7 / 4 / 3          | 9 / 5 / 3                                     |
| [Loader](loader.tla.ts)               | 8 / 5 / 4          | 8 / 5 / 4                                     |
| [Meals](meals.tla.ts)                 | 41 / 5 / 2         | 33 / 4 / 2                                    |
| [Rotation](rotation.tla.ts)           | 2,871 / 41 / 2     | 2,871 / 41 / 2                                |
| [Timing](timing.tla.ts)               | 81 / 2 / 2         | 81 / 2 / 2                                    |
| [Viewer](viewer.tla.ts)               | 12 / 7 / 4         | 13 / 6 / 3                                    |
| Bun, actual files and dates           | 2 passed, 3 failed | 6 passed, including a new year-boundary check |
| Chromium, static export               | 6 failed           | 6 passed                                      |

`-continue` explores beyond a failure. Counts include repeated transitions. Distinct states can combine different inputs with the same result. No model exports were skipped. `-frame` lists the actions and bounds; its summary is not the generated implementation.

## Counterexamples in checker order

The checker prints positions in generated `ProgramCode`. The references here map each call to the **original** source at `ab9feda`, relative to `src/`. All dates below are in 2026, IST. Each row starts from its model's initial state.

| #   | Invariant and steps                                                                | Observed violation                                                                         | Original source                                                                   |
| --- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| 1   | `dishesMatchLabel`: on `/week/3/`, `chooseFour()`                                  | While Menu 4 loads, Menu 3's dishes remain visible.                                        | `components/MenuViewer.tsx:212–238,312–331`                                       |
| 2   | `failureOffersRetry`: `chooseFour()` → `finish(false)`                             | The request fails. Only the console reports it, leaving Menu 3 under Menu 4 without retry. | `components/MenuViewer.tsx:224–234,326–331`                                       |
| 3   | `requestedWeek`: `request()` on Oct 4 at 23:59:59 → `finishRead(true)` at midnight | Menu 4 gets Oct 5 dates instead of Sep 28. The read discarded the requested date.          | `data/weeks/index.ts:13–15,23–30`; `lib/menuFile.ts:153–160`                      |
| 4   | `earliestAvailable`: `lookup(false,true,false)` on Mon Oct 5 at 22:30              | Tuesday has no meals. Lookup stops there and misses Wednesday's lunch.                     | `lib/date.ts:117–127`                                                             |
| 5   | `earliestAvailable`: `lookup(false,false,true)` on Sun Oct 11 at 17:30             | Lookup wraps back to Oct 5 lunch instead of returning null.                                | `lib/date.ts:118–124`                                                             |
| 6   | `matchesSelection`: `tick()`                                                       | The label and link advance to Menu 4 but the effect leaves Menu 3 loaded.                  | `components/MenuViewer.tsx:165–171,212–238,355`                                   |
| 7   | `matchesSelection`: `tick()` → `select(3)`                                         | The selector still treats 3 as automatic. The override stays unset, with 3 loaded under 4. | `components/WeekSelector.tsx:92–111,127–134`; `components/MenuViewer.tsx:312–315` |
| 8   | `currentDates`: `select(4)` → `tick()`                                             | Pinned Menu 4 retains Dec 14 dates instead of Dec 21.                                      | `components/MenuViewer.tsx:165–171,212–238,285–299`                               |
| 9   | `honorsChoice`: `select(4)` → `tick()` → `select(3)`                               | Selecting 3 resets the override and leaves 4 selected.                                     | `components/WeekSelector.tsx:92–111,127–134`; `components/MenuViewer.tsx:312–315` |
| 10  | `currentDates`: `select(4)` → `tick()` → `reset()`                                 | Reset hits the same-name cache. Dec 14 dates persist.                                      | `components/MenuViewer.tsx:212–220`; `components/WeekSelector.tsx:146–156`        |

The browser also reproduced stale dates in `ComprehensiveWeekView.tsx:253–256`. This was a second consumer of dated data, not an eleventh checker trace. The app can still show a past day for browsing when the week has ended; the lookup no longer identifies it as an upcoming meal.

## What the searches cover

- **Direct imports:** meals uses a six-day `buildWeekMenu` with Monday lunch, optional Tuesday and Wednesday lunches and two clock values (8 cases). Timing uses all four Monday lunch/dinner presence combinations, Tuesday dinner and 10 IST minute boundaries (40 cases). Meal end minutes are inclusive. Rotation checks the millisecond before and the instant of seven Mondays around Oct 13, 2025, each with automatic selection or overrides 1–4 (70 cases).
- **Loader:** one request with two possible completion times. TLA-ts cannot load Node's `path` dependency or run the asynchronous read. The model calls the real rotation and menu builder, passing completion time before and request time after. The Bun test moves the clock during real file I/O and compares the returned menu to the committed JSON.
- **Viewer:** the home page starts restored on week 63, Menu 3. A tick moves Dec 20 at 23:59:30 to Dec 21 at 00:00:30. It can select 3 or 4 and reset repeatedly. Zero means automatic. Each step observes a settled successful load. The fixed model calls `getWeekOverride`, `getMenuNameForOverriddenWeek` and `menuForMonday`; it checks the week of the first date key. The browser checks real labels, dishes and links.
- **Fetch:** one live request from Menu 3 to 4, success or failure, reset at any stage and repeatable retries. The model treats an aborted callback as a no-op, as guarded by the component. It collapses body decoding into completion and observes reset after the cached document is restored. The fixed version uses `getMenuStatus`. Chromium tests hold a response across reset and return one HTTP 503 followed by success.

The same invariants and input domains apply on both revisions. The loader, viewer and fetch transitions changed to reflect the implementation. The checker does not execute React, browser scheduling or network I/O. It does not combine every rollover with in-flight requests, check arbitrary documents or clocks, prove progress, or cover unrelated pages, tooling or the Cloudflare runtime.
