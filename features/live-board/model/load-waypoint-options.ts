/**
 * The Appointment editor's view of a load's stops: which one a manual ETA
 * lands on, and what that stop already holds. Kept out of the query hook so
 * the picking rule can be tested on its own.
 */

/**
 * `Dallas, TX` — the same short form the board's own waypoints arrive in. The
 * load detail's place summary has no `short_address` of its own, so it is
 * rebuilt here from city/state, falling back to whatever name the place has.
 */
export const shortAddressOf = (
  place:
    | {
        city?: string | null;
        state?: string | null;
        display_name?: string | null;
        name?: string | null;
      }
    | null
    | undefined,
): string => {
  if (!place) return "";
  const cityState = [place.city, place.state].filter(Boolean).join(", ");
  return cityState || place.display_name || place.name || "";
};

/** One stop as the Appointment editor needs it: which to write to, and what it already holds. */
export interface LoadWaypointOption {
  uuid: string;
  order: number;
  type: string | null;
  shortAddress: string;
  /** Done with — a manual ETA on it would describe the past. */
  isCompleted: boolean;
  /** The stop the driver is working toward (`Load.current_waypoint_id`). */
  isCurrent: boolean;
  manualEtaStart: string | null;
  manualEtaEnd: string | null;
}

/**
 * Which stop a manual ETA lands on when the dispatcher hasn't picked one: the
 * stop being worked toward, else the first one still ahead, else — every stop
 * finished — the last. Never a completed stop while an open one exists, since
 * an expected arrival for a stop already behind the truck means nothing.
 */
export const pickDefaultWaypoint = (
  waypoints: LoadWaypointOption[],
): LoadWaypointOption | undefined => {
  const byOrder = [...waypoints].sort((a, b) => a.order - b.order);
  return (
    byOrder.find((waypoint) => waypoint.isCurrent) ??
    byOrder.find((waypoint) => !waypoint.isCompleted) ??
    byOrder[byOrder.length - 1]
  );
};
