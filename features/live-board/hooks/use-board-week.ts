import { useEffect, useMemo, useState } from "react";
import { isSameDay, parseISO, startOfTomorrow } from "date-fns";

import { getBoardWeek, type BoardWeek } from "../model/week";

/**
 * The board's week, kept current while the page stays open — the board is
 * left open all day, and overnight into a new week. The day is re-read at
 * local midnight and whenever the tab comes back into view (a sleeping laptop
 * or a throttled background tab can miss the timer). A new day re-renders the
 * board (today's header); only a new week changes the returned object — a new
 * fetch and new day columns.
 */
export function useBoardWeek(): BoardWeek {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const refresh = () => {
      const current = new Date();
      if (!isSameDay(current, now)) setNow(current);
    };
    // A second past midnight, so the new date is surely in.
    const timer = setTimeout(refresh, startOfTomorrow().getTime() - Date.now() + 1000);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [now]);

  const weekStart = getBoardWeek(now).startDate;
  return useMemo(() => getBoardWeek(parseISO(weekStart)), [weekStart]);
}
