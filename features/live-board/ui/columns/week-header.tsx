"use client";

import { format, isToday } from "date-fns";

import { WEEK_REACH_COL, WEEK_TOTALS_COL } from "./week-scroller";

const LABEL =
  "flex min-w-0 items-center border-l border-line px-3 text-sm font-medium text-muted-foreground";

/**
 * The week column's header (Figma 5057:94230): one label per day — "Mon 05" —
 * over the day cells below it, today's in the primary label colour; then the
 * calendar's Totals and Reach / Balance, past the days.
 */
export function WeekHeader({ days }: { days: Date[] }) {
  return (
    // The header's own grey: a pinned header cell paints itself white, the
    // rest of the header row is `surface-secondary` (Figma: one grey band).
    <div className="flex min-w-0 flex-1 bg-surface-secondary">
      {days.map((day) => (
        <div
          key={day.toISOString()}
          data-today={isToday(day) || undefined}
          className={`${LABEL} flex-1 basis-0 first:border-l-0 data-today:text-label`}
        >
          <span className="truncate">{format(day, "EEE dd")}</span>
        </div>
      ))}
      <div className={`${LABEL} shrink-0`} style={{ width: WEEK_TOTALS_COL }}>
        <span className="truncate">Totals</span>
      </div>
      <div className={`${LABEL} shrink-0`} style={{ width: WEEK_REACH_COL }}>
        <span className="truncate">Reach / Balance</span>
      </div>
    </div>
  );
}
