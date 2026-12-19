import { useMemo, useState } from "react";
import { formatDateKey, getISTNow, startOfISTWeek } from "@/lib/date";
import { menuForMonday } from "@/lib/menuFile";
import type { WeekMenu } from "@/lib/types";
import { useMountEffect } from "./useMountEffect";

export function useMenuCalendar(week: WeekMenu, initialNow: Date) {
  // Hydrate with the export's clock before switching to the browser's clock.
  const [now, setNow] = useState(initialNow);
  useMountEffect(() => {
    const refresh = () => setNow(getISTNow());
    refresh();
    const timer = setInterval(refresh, 60000);
    return () => clearInterval(timer);
  });

  const monday = formatDateKey(startOfISTWeek(now));
  const menu = useMemo(() => menuForMonday(week.menu, monday), [week.menu, monday]);
  return { now, menu };
}
