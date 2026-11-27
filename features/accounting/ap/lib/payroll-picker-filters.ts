/** Which stop frames a trip's `period`: its first pickup or its last dropoff. */
export type PayrollPickerWaypointType = "pickup" | "dropoff";

export interface PayrollPickerFilterClauses {
  /** Inclusive window on the scheduled appointment. Both ends or neither. */
  periodStart?: string | null;
  periodEnd?: string | null;
  /** Trips picker only. Omitted → a trip matches when either stop is in `period`. */
  waypointType?: PayrollPickerWaypointType | null;
  /** Trips picker only: the trip's own lifecycle status, e.g. `completed`. */
  tripStatus?: string | null;
  /** Drivers picker only: has an active contract, or not. */
  employmentStatus?: "active" | "inactive" | null;
}

/**
 * The `filters` JSON for `GET /payroll-runs/trips` and `…/drivers`.
 *
 * The window and the stop type used to be plain params (`period_start`,
 * `period_end`, `stop_type`, `employment`); both pickers now take them as
 * filter keys like every other list. Undefined when there is nothing to send,
 * so the request carries no `filters` at all.
 */
export const buildPayrollPickerFilters = ({
  periodStart,
  periodEnd,
  waypointType,
  tripStatus,
  employmentStatus,
}: PayrollPickerFilterClauses): string | undefined => {
  const filters: Record<string, Record<string, string>> = {};
  if (periodStart && periodEnd) filters.period = { $gte: periodStart, $lte: periodEnd };
  if (waypointType) filters.waypoint_type = { $eq: waypointType };
  if (tripStatus) filters.trip_status = { $eq: tripStatus };
  if (employmentStatus) filters.employment_status = { $eq: employmentStatus };
  return Object.keys(filters).length ? JSON.stringify(filters) : undefined;
};
