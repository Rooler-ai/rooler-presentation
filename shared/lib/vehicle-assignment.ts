import type { VehicleAssignmentRead } from "@/shared/api/generated/models";

/**
 * Odometer travelled over an assignment episode — only meaningful once BOTH
 * ends have been recorded. An open episode (or one whose drop-off mileage was
 * never entered) has no difference to report, so this returns `null` rather
 * than treating a missing reading as zero.
 */
export const assignmentMiles = (episode: VehicleAssignmentRead): number | null =>
  typeof episode.pickup_mile === "number" && typeof episode.drop_off_mile === "number"
    ? episode.drop_off_mile - episode.pickup_mile
    : null;

/** A mileage reading with thousands separators; `null` when there is none. */
export const formatAssignmentMile = (value: number | null | undefined): string | null =>
  typeof value === "number" ? value.toLocaleString("en-US") : null;
