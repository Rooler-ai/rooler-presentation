import type { SafetyChangedEvent } from "@/shared/realtime/types";

/** What a `safety.changed` signal asks of the score caches. */
export type DriverSafetyScoreRefetch =
  /** One driver's score moved — refetch `detail(cid, driverUuid)`. */
  | { driverUuid: string }
  /** A bulk change names no driver — refetch every cached score. */
  | { driverUuid: null };

/**
 * The backend pushes `safety.changed` with `area: "drivers"`, `entity:
 * "driver"`, `uuid` = the driver and `kind: "driver_safety_score.changed"`
 * whenever a score or band moves (docs/guides/hr/14-driver-safety-score.md);
 * a burst arrives as `safety.bulk_changed` with no uuid. Everything else on
 * the channel (`driver.qualification_changed` included) leaves the score alone.
 */
export const driverSafetyScoreRefetch = (
  event: SafetyChangedEvent,
): DriverSafetyScoreRefetch | null => {
  if (event.area !== "drivers") return null;
  if (event.kind === "safety.bulk_changed" || event.uuid === null) return { driverUuid: null };
  if (event.kind === "driver_safety_score.changed") return { driverUuid: event.uuid };
  return null;
};
