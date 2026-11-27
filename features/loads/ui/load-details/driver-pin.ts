import type { DriverPosition } from "../../model/driver-position";
import type { LoadTrip } from "../../model/types";
import { formatPositionAge, formatSpeedFromKph, positionAge } from "./formatters";
import type { DriverPin } from "./trip-map-section";

/**
 * The truck marker (Figma 2926:75196) for a resolved position — shared by the
 * load page and the Mapping modal so the same truck reads the same in both.
 * The age is read when the position changes, the same rule the Speed card
 * follows: a reading does not silently become fresh, it only ages across the
 * 15-minute line, and every new fix re-runs this anyway.
 */
export function toDriverPin(
  position: DriverPosition,
  trip: Pick<LoadTrip, "drivers" | "truck"> | null | undefined,
  nowMs: number = Date.now(),
): DriverPin {
  const age = positionAge(position.at, nowMs);
  const primaryDriver =
    (trip?.drivers ?? []).find((driver) => driver.is_primary) ?? trip?.drivers?.[0];
  return {
    lat: position.lat,
    lng: position.lng,
    heading: position.heading,
    label: primaryDriver?.name || trip?.truck?.truck_number || "Driver",
    detail: [
      position.location,
      formatSpeedFromKph(position.speedKph),
      /* Phone GPS is seconds old and telematics up to ten minutes — the
         tooltip names the feed because the same "3 min ago" means very
         different things depending on which one wrote it. */
      age === "unknown" ? "age unknown" : (formatPositionAge(position.at, nowMs) ?? "age unknown"),
      position.source === "phone_gps" ? "phone GPS" : "telematics",
    ]
      .filter(Boolean)
      .join(" · "),
    stale: age !== "fresh",
  };
}
