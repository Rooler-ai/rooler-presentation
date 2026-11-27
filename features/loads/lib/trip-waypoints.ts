import type { Load, LoadTrip, Waypoint } from "../model/types";

/**
 * Every trip of a load, oldest first (BAC-293) — the order the load page's trip
 * pills and the Routing page's trip picker read in. The API puts the CURRENT
 * trip first (verified on dev), so they are sorted by the sequential
 * `internal_id`, numerically (`…-10` after `…-9`). Trips missing one go last,
 * in API order — a comparator that called them equal to everything would not
 * be a consistent order at all. A load whose detail carries no `trips` (an
 * older payload) falls back to its one current trip.
 */
export function tripsOfLoad(load: Pick<Load, "trip" | "trips">): LoadTrip[] {
  const list = load.trips?.length ? load.trips : load.trip ? [load.trip] : [];
  return [...list].sort((a, b) => {
    if (a.internal_id && b.internal_id) {
      return a.internal_id.localeCompare(b.internal_id, undefined, { numeric: true });
    }
    return Number(!a.internal_id) - Number(!b.internal_id);
  });
}

/**
 * The stops belonging to ONE trip of a load (BAC-293).
 *
 * A load can carry several trips after a relay split, and each stop records the
 * trip it was run on. Stops with no stamp are the current trip's — they predate
 * the field. A trip whose stops are all unstamped (a legacy trip) would filter
 * down to nothing, so it falls back to the whole route: a map with the wrong
 * scope is a smaller lie than an empty one.
 *
 * `waypoints` is taken in whatever order the caller holds them (the edit mode
 * has its own staged reorder), and returned in that order.
 */
export function waypointsForTrip(
  waypoints: Waypoint[],
  tripUuid: string | null | undefined,
  /** The load's current trip — whose uuid an unstamped stop resolves to. */
  currentTripUuid: string | null | undefined,
): Waypoint[] {
  if (!tripUuid) return waypoints;
  const scoped = waypoints.filter((w) => (w.trip_uuid ?? currentTripUuid) === tripUuid);
  return scoped.length ? scoped : waypoints;
}

const DONE_STATUSES = new Set<Waypoint["waypoint_status"]>(["completed", "skipped"]);

/**
 * The stop the load page should open on when nobody has clicked one yet.
 *
 * The backend's `current_waypoint_uuid` wins while it still points at work to
 * do. Otherwise the first stop that is not completed or skipped — the one the
 * driver is heading to — and, once the whole route is done, the last stop, so
 * a finished trip opens on where it ended rather than where it began.
 */
export function defaultWaypointFor(
  waypoints: Waypoint[],
  currentWaypointUuid: string | null | undefined,
): Waypoint | null {
  const isOpen = (w: Waypoint) => !DONE_STATUSES.has(w.waypoint_status);
  const current = currentWaypointUuid
    ? waypoints.find((w) => w.uuid === currentWaypointUuid && isOpen(w))
    : undefined;
  return current ?? waypoints.find(isOpen) ?? waypoints.at(-1) ?? null;
}
