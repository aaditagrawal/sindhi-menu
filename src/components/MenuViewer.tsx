"use client";

import * as stylex from "@stylexjs/stylex";
import * as React from "react";
import { useMenuCalendar } from "@/hooks/useMenuCalendar";
import type { MealKey, WeekMenu } from "@/lib/types";
import {
  findCurrentOrUpcomingMeal,
  pickHighlightMealForDay,
  sortDateKeysAsc,
  parseDateKey,
  formatISTShortDate,
} from "@/lib/date";
import {
  getMenuNameForOverriddenWeek,
  getMenuNumberForWeek,
  getMenuStatus,
  getWeekNumberFromDate,
  type MenuName,
  type MenuResult,
} from "@/lib/menuManager";
import { buildWeekMenu, type MenuFile } from "@/lib/menuFile";
import { ErrorState } from "@/components/ErrorState";
import { MealCarousel } from "@/components/MealCarousel";
import { InlineSelect } from "@/components/InlineSelect";
import { WeekSelector } from "@/components/WeekSelector";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Grid3X3 } from "lucide-react";

const WEEK_OVERRIDE_STORAGE_KEY = "sindhi-menu-week-override";

const styles = stylex.create({
  root: {
    display: "flex",
    flexDirection: "column",
    rowGap: "1rem",
  },
  header: {
    display: "flex",
    flexDirection: "column",
    rowGap: "0.375rem",
  },
  title: {
    fontSize: {
      default: "28px",
      "@media (min-width: 640px)": "32px",
      "@media (min-width: 1024px)": "38px",
    },
    fontWeight: 600,
    letterSpacing: "-0.02em",
    lineHeight: 1.1,
  },
  description: {
    fontSize: {
      default: "0.875rem",
      "@media (min-width: 1024px)": "0.9375rem",
    },
    lineHeight: 1.45,
    color: "var(--muted-foreground)",
  },
  note: {
    fontSize: {
      default: "0.875rem",
      "@media (min-width: 1024px)": "0.9375rem",
    },
    lineHeight: 1.45,
    color: "var(--muted-foreground)",
  },
  controls: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: {
      default: "1rem",
      "@media (min-width: 1024px)": "1.5rem",
    },
    rowGap: "0.75rem",
  },
  extras: {
    display: "flex",
    flexDirection: "column",
    rowGap: "0.75rem",
    marginTop: "0.5rem",
  },
  extrasTitle: {
    fontSize: "1.125rem",
    lineHeight: "calc(1.75 / 1.125)",
    fontWeight: 600,
  },
  extrasDescription: {
    fontSize: "0.875rem",
    lineHeight: "calc(1.25 / 0.875)",
    color: "var(--muted-foreground)",
  },
  extrasGrid: {
    display: "grid",
    gridTemplateColumns: {
      default: "repeat(1, minmax(0, 1fr))",
      "@media (min-width: 640px)": "repeat(2, minmax(0, 1fr))",
      "@media (min-width: 1280px)": "repeat(3, minmax(0, 1fr))",
    },
    rowGap: "0.5rem",
    columnGap: "0.5rem",
  },
  extra: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    columnGap: "0.75rem",
    borderRadius: "calc(var(--radius) - 2px)",
    borderWidth: "1px",
    borderColor: "color-mix(in oklab, var(--border) 60%, transparent)",
    backgroundColor: "var(--card)",
    paddingInline: "0.75rem",
    paddingBlock: "0.5rem",
  },
  extraName: {
    fontSize: "0.875rem",
    lineHeight: "calc(1.25 / 0.875)",
  },
  extraPrice: {
    fontSize: "0.875rem",
    lineHeight: "calc(1.25 / 0.875)",
    color: "var(--muted-foreground)",
    fontVariantNumeric: "tabular-nums",
  },
  actions: {
    display: "flex",
    marginTop: "0.5rem",
  },
  buttonIcon: {
    height: "1rem",
    width: "1rem",
    marginRight: "0.5rem",
  },
});

/** Fetch the menu document for a rotation week and project it onto the current IST week. */
async function fetchMenu(menuName: MenuName, signal: AbortSignal): Promise<WeekMenu> {
  const res = await fetch(`/${menuName}.json`, { signal });
  if (!res.ok) throw new Error(`Failed to load ${menuName}.json`);
  // SAFETY: this is the same `public/menu*.json` document the server reads in `@/data/weeks`;
  // it is served from this app's own origin and authored against `MenuFile`, whose fields are all
  // optional, so `buildWeekMenu` normalises any drift instead of trusting the payload's shape.
  const file = (await res.json()) as MenuFile;
  return buildWeekMenu(file, "Weekly menu");
}

/** Read a previously chosen rotation week; ignores anything the user hand-edited into storage. */
function readStoredWeekOverride(): number | null {
  const saved = window.localStorage.getItem(WEEK_OVERRIDE_STORAGE_KEY);
  if (saved === null) return null;
  const weekNumber = Number.parseInt(saved, 10);
  return Number.isFinite(weekNumber) ? weekNumber : null;
}

/** Coordinate rotation overrides, day selection, and the current meal view. */
export function MenuViewer({
  initialWeek,
  initialMenuName,
  initialNow,
  initialWeekOverride,
}: {
  initialWeek: WeekMenu;
  initialMenuName: MenuName;
  initialNow: Date;
  initialWeekOverride?: number;
}) {
  const [result, setResult] = React.useState<MenuResult | null>({
    menuName: initialMenuName,
    week: initialWeek,
  });
  const loadedWeek = result?.week ?? initialWeek;
  const currentWeek = useMenuCalendar(loadedWeek, initialNow);
  const { now } = currentWeek;
  const calendarWeek = getWeekNumberFromDate(now);

  const [weekOverride, setWeekOverride] = React.useState<number | null>(
    initialWeekOverride ?? null,
  );
  const { menuName } = getMenuNameForOverriddenWeek(weekOverride, now);
  const [hasRestoredOverride, setHasRestoredOverride] = React.useState(false);

  // The numbered route takes precedence over any preference stored in the browser.
  React.useEffect(() => {
    setWeekOverride(initialWeekOverride ?? readStoredWeekOverride());
    setHasRestoredOverride(true);
  }, [initialWeekOverride]);

  const status = getMenuStatus(menuName, result);

  const sortedDayKeys = React.useMemo(
    () => sortDateKeysAsc(Object.keys(currentWeek.menu)),
    [currentWeek.menu],
  );

  const [dateKey, setDateKey] = React.useState<string>("");

  // Save week override to localStorage when it changes
  React.useEffect(() => {
    if (!hasRestoredOverride) return;
    if (weekOverride !== null) {
      window.localStorage.setItem(WEEK_OVERRIDE_STORAGE_KEY, weekOverride.toString());
    } else {
      window.localStorage.removeItem(WEEK_OVERRIDE_STORAGE_KEY);
    }
  }, [hasRestoredOverride, weekOverride]);

  // The server already rendered `initialMenuName`. Fetch only when the rotation
  // or a saved override points at a different immutable menu document.
  React.useEffect(() => {
    if (!hasRestoredOverride || status !== "loading") return;
    if (menuName === initialMenuName) {
      setResult({ menuName, week: initialWeek });
      return;
    }

    const controller = new AbortController();
    async function loadCurrentWeek() {
      try {
        const week = await fetchMenu(menuName, controller.signal);
        if (controller.signal.aborted) return;
        setResult({ menuName, week });
      } catch {
        if (controller.signal.aborted) return;
        setResult({ menuName, week: null });
      }
    }

    void loadCurrentWeek();
    return () => controller.abort();
  }, [hasRestoredOverride, menuName, status, initialMenuName, initialWeek]);

  React.useEffect(() => setDateKey(""), [currentWeek.menu]);
  const pointer = findCurrentOrUpcomingMeal(currentWeek, now);
  const effectiveDateKey = currentWeek.menu[dateKey]
    ? dateKey
    : (pointer?.dateKey ?? sortedDayKeys[0] ?? "");
  const day = currentWeek.menu[effectiveDateKey];

  const order: MealKey[] = ["lunch", "dinner"];
  const meals = day
    ? order
        .filter((k) => day.meals[k])
        .map((k) => ({
          key: k,
          meal: day.meals[k]!,
          timeRange: `${day.meals[k]!.startTime} – ${day.meals[k]!.endTime} IST`,
          title: k[0].toUpperCase() + k.slice(1),
        }))
    : [];

  const extras = React.useMemo(() => {
    const data = loadedWeek.extras;
    if (!data || data.items.length === 0) return undefined;
    let formatter: Intl.NumberFormat | undefined;
    try {
      formatter = new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: data.currency,
        maximumFractionDigits: 0,
        minimumFractionDigits: 0,
      });
    } catch {
      formatter = undefined;
    }
    return { data, formatter };
  }, [loadedWeek.extras]);

  const picked = pickHighlightMealForDay(currentWeek, effectiveDateKey, now);
  const highlightKey: MealKey = picked?.mealKey ?? meals[0]?.key ?? "lunch";
  const isPrimaryUpcoming = Boolean(picked?.isPrimaryUpcoming);
  const isLive = Boolean(
    pointer &&
    pointer.isOngoing &&
    pointer.dateKey === effectiveDateKey &&
    pointer.mealKey === highlightKey,
  );

  const dayOptions = sortedDayKeys.map((key) => {
    const entry = currentWeek.menu[key];
    const parsed = parseDateKey(key);
    const isValidDate = !Number.isNaN(parsed.getTime());
    const dayLabel =
      entry?.day ??
      (isValidDate
        ? parsed.toLocaleDateString(undefined, {
            weekday: "long",
            timeZone: "Asia/Kolkata",
          })
        : key);
    const dateLabel = entry?.displayDate ?? (isValidDate ? formatISTShortDate(parsed) : key);
    return { label: `${dayLabel} • ${dateLabel}`, value: key };
  });

  return (
    <div {...stylex.props(styles.root)}>
      <header {...stylex.props(styles.header)}>
        <div {...stylex.props(styles.title)}>{loadedWeek.foodCourt}</div>
        <p {...stylex.props(styles.description)}>Weekly rotating menu (4-week cycle)</p>
        <p {...stylex.props(styles.note)}>
          Sometimes, the Sindhi mess doesn&apos;t adhere to any menu.
        </p>
      </header>

      <div {...stylex.props(styles.controls)}>
        <WeekSelector
          onWeekChange={setWeekOverride}
          calendarWeek={calendarWeek}
          currentOverride={weekOverride}
        />
        {status === "ready" && (
          <InlineSelect
            label="Day"
            value={effectiveDateKey}
            options={dayOptions}
            onChange={(v) => setDateKey(String(v))}
          />
        )}
      </div>

      {status === "ready" ? (
        <MealCarousel
          meals={meals}
          highlightKey={highlightKey}
          isPrimaryUpcoming={isPrimaryUpcoming}
          isLive={isLive}
        />
      ) : status === "error" ? (
        <ErrorState
          message="Couldn't load this menu."
          hint="Try again or choose another menu."
          onRetry={() => setResult(null)}
        />
      ) : (
        <p role="status" {...stylex.props(styles.description)}>
          Loading menu…
        </p>
      )}

      {status === "ready" && extras ? (
        <section {...stylex.props(styles.extras)}>
          <h2 {...stylex.props(styles.extrasTitle)}>{extras.data.category}</h2>
          <p {...stylex.props(styles.extrasDescription)}>
            Prices are listed in {extras.data.currency}.
          </p>
          <ul {...stylex.props(styles.extrasGrid)} aria-label={`${extras.data.category} add-ons`}>
            {extras.data.items.map((item) => (
              <li key={item.name} {...stylex.props(styles.extra)}>
                <span {...stylex.props(styles.extraName)}>{item.name}</span>
                <span {...stylex.props(styles.extraPrice)}>
                  {extras.formatter?.format(item.price) ?? `${extras.data.currency} ${item.price}`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div {...stylex.props(styles.actions)}>
        <Button asChild variant="outline">
          <Link
            href={`/week/${getMenuNumberForWeek(weekOverride ?? calendarWeek)}/full`}
            title="View full week menu"
          >
            <Grid3X3 {...stylex.props(styles.buttonIcon)} />
            View Full Week Menu
          </Link>
        </Button>
      </div>
    </div>
  );
}
