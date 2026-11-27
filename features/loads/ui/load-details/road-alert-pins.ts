import {
  roadAlertDistanceLabel,
  roadAlertFacts,
  roadAlertStatusLabel,
  roadAlertTitle,
  type RoadAlertHazard,
} from "@/entities/road-alert";
import { formatRelativeDayTime } from "@/shared/lib/format-relative-day-time";

import type { RoadAlertPin } from "./trip-map-section";

/**
 * A load's road alerts reduced to the map pins of ONE trip: a pin per hazard,
 * at its current stage, with the hover card's text already in US units.
 *
 * - Only the trip being shown — a split load's other trips keep their own.
 * - A hazard without usable coordinates is still in the Road alerts tab; it
 *   just cannot be a pin.
 * - In the list's order (critical and still ahead first). Which pin paints on
 *   top is NOT this order — the map layers them by `critical` / `past`.
 *
 * `isActive` is `useRoadAlertHazards().isActive`, so a pin steps back exactly
 * when its row in the tab does; `now` is the clock the times are read against.
 */
export function toRoadAlertPins(
  hazards: readonly RoadAlertHazard[],
  {
    tripUuid,
    now,
    isActive,
  }: {
    tripUuid: string | null | undefined;
    now: number;
    isActive: (hazard: RoadAlertHazard) => boolean;
  },
): RoadAlertPin[] {
  if (!tripUuid) return [];
  const pins: RoadAlertPin[] = [];

  for (const hazard of hazards) {
    const { position } = hazard;
    if (hazard.tripUuid !== tripUuid || !position) continue;
    if (!Number.isFinite(position.latitude) || !Number.isFinite(position.longitude)) continue;

    pins.push({
      key: hazard.key,
      lat: position.latitude,
      lng: position.longitude,
      critical: hazard.isCritical,
      past: !isActive(hazard),
      title: roadAlertTitle(hazard),
      stage: roadAlertStatusLabel(hazard),
      facts: roadAlertFacts(hazard),
      meta: [
        formatRelativeDayTime(hazard.recordedAt, new Date(now)),
        roadAlertDistanceLabel(hazard),
      ].filter((cell): cell is string => Boolean(cell)),
    });
  }

  return pins;
}
