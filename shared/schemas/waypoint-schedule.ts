import type { z } from "zod";

/**
 * Schedule fields shared by the create-load and edit-waypoints forms.
 * Empty string and null both mean "not scheduled".
 */
export interface WaypointScheduleFields {
  scheduled_start_date?: string | null;
  scheduled_start_time?: string | null;
  scheduled_end_date?: string | null;
  scheduled_end_time?: string | null;
}

/** ISO strings ("YYYY-MM-DD" / "HH:MM") compare correctly as plain text. */
export const isBefore = (
  aDate: string,
  aTime: string | null | undefined,
  bDate: string,
  bTime: string | null | undefined,
) => aDate < bDate || (aDate === bDate && Boolean(aTime) && Boolean(bTime) && aTime! < bTime!);

/**
 * Cross-field schedule rules for a waypoint list, attached via `.superRefine`
 * on the `waypoints` array of both the create-load and edit-waypoints schemas
 * (QF-17):
 *
 * - within a stop, the end can't be earlier than the start
 *   (issue on `[index, "scheduled_end_time"]`);
 * - across stops, a stop can't start earlier than the previous scheduled stop
 *   in list order (issue on `[index, "scheduled_start_time"]`). Stops without
 *   a start date are skipped, not treated as violations.
 */
export function addWaypointScheduleIssues(
  waypoints: readonly WaypointScheduleFields[],
  ctx: z.RefinementCtx,
) {
  let prev: { index: number; date: string; time: string | null | undefined } | null = null;

  waypoints.forEach((w, index) => {
    if (
      w.scheduled_start_date &&
      w.scheduled_end_date &&
      isBefore(
        w.scheduled_end_date,
        w.scheduled_end_time,
        w.scheduled_start_date,
        w.scheduled_start_time,
      )
    ) {
      ctx.addIssue({
        code: "custom",
        message: "End time can't be earlier than start time",
        path: [index, "scheduled_end_time"],
      });
    }

    if (!w.scheduled_start_date) return;
    if (prev && isBefore(w.scheduled_start_date, w.scheduled_start_time, prev.date, prev.time)) {
      ctx.addIssue({
        code: "custom",
        message: "Can't be scheduled earlier than the previous stop",
        path: [index, "scheduled_start_time"],
      });
    }
    prev = { index, date: w.scheduled_start_date, time: w.scheduled_start_time };
  });
}
