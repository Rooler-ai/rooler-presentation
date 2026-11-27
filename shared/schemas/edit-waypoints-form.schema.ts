import { z } from "zod";

import { addWaypointScheduleIssues, isBefore } from "./waypoint-schedule";

export const editWaypointFieldsSchema = z.object({
  uuid: z.guid(),
  type: z.enum(["pickup", "dropoff"]),
  place_uuid: z.guid().nullable(),
  /** `YYYY-MM-DD` or empty string (= not scheduled). */
  scheduled_start_date: z.string(),
  /** `HH:MM` or empty string. */
  scheduled_start_time: z.string(),
  scheduled_end_date: z.string(),
  scheduled_end_time: z.string(),
  /**
   * Check-in / check-out are the ACTUALS — when the truck really arrived and
   * left — against the schedule above, and the backend stores each as a single
   * `date-time` instant rather than a date and a time field. The form still
   * splits them into halves, because the edit cell is the same date|time picker
   * the schedule uses; `diffWaypointValues` joins them back into one instant.
   * Both halves empty = not checked in/out.
   */
  check_in_date: z.string(),
  check_in_time: z.string(),
  check_out_date: z.string(),
  check_out_time: z.string(),
});

/**
 * Rules for the actuals, which the schedule rules above do not cover:
 *
 * - a half-set stamp is refused rather than saved. One instant needs both
 *   halves, and guessing the missing one (midnight, now) would write a time
 *   the truck did not arrive at;
 * - check-out can't precede check-in on the same stop.
 *
 * Deliberately NOT enforced: a check-out with no check-in (a dispatcher
 * correcting one end of a stop the driver mis-recorded is exactly who edits
 * this), and any relation to the scheduled window — arriving early or a day
 * late is a fact, not a validation error.
 */
function addWaypointActualIssues(
  waypoints: readonly {
    check_in_date: string;
    check_in_time: string;
    check_out_date: string;
    check_out_time: string;
  }[],
  ctx: z.RefinementCtx,
) {
  waypoints.forEach((w, index) => {
    if (Boolean(w.check_in_date) !== Boolean(w.check_in_time)) {
      ctx.addIssue({
        code: "custom",
        message: w.check_in_date ? "Add a check-in time" : "Pick a check-in date",
        path: [index, "check_in_time"],
      });
    }
    if (Boolean(w.check_out_date) !== Boolean(w.check_out_time)) {
      ctx.addIssue({
        code: "custom",
        message: w.check_out_date ? "Add a check-out time" : "Pick a check-out date",
        path: [index, "check_out_time"],
      });
    }
    if (
      w.check_in_date &&
      w.check_in_time &&
      w.check_out_date &&
      w.check_out_time &&
      isBefore(w.check_out_date, w.check_out_time, w.check_in_date, w.check_in_time)
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Check-out can't be earlier than check-in",
        path: [index, "check_out_time"],
      });
    }
  });
}

export const editWaypointsFormSchema = z.object({
  waypoints: z
    .array(editWaypointFieldsSchema)
    .superRefine(addWaypointScheduleIssues)
    .superRefine(addWaypointActualIssues),
});

/** Inline-edit of the waypoint strip on the load-details page — one row per waypoint uuid. */
export type EditWaypointFieldsValues = z.infer<typeof editWaypointFieldsSchema>;
export type EditWaypointsFormValues = z.infer<typeof editWaypointsFormSchema>;
