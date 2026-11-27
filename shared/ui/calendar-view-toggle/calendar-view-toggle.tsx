"use client";

import { TableViewToggle } from "@/shared/ui/table-view-toggle";

export interface CalendarViewToggleProps {
  /** Stable, board-wide key the toggle state is persisted under. */
  viewKey: string;
  /** Switch element id (must be unique on the page). Defaults to `viewKey`. */
  id?: string;
  label?: string;
}

/**
 * "Calendar" view toggle rendered inside a board's Table Settings — the
 * calendar preset of `TableViewToggle`. Persisted via `useCalendarView`.
 */
export function CalendarViewToggle({ viewKey, id, label = "Calendar" }: CalendarViewToggleProps) {
  return <TableViewToggle viewKey={viewKey} flag="calendar" label={label} id={id ?? viewKey} />;
}
