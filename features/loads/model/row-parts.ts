/**
 * Pieces shared by every "load as a table row" shape.
 *
 * `GET /loads` and the AR available-loads picker now return the same lean row
 * (`LoadListRead` / `ArAvailableLoadRead`): a flattened crew, the two ends of
 * the route pre-picked as `WaypointBrief`, and embedded tags. These helpers map
 * those fragments once so the loads board and the picker can't drift apart.
 */

import type { TagSummary, WaypointBrief } from "@/shared/api/generated/models";

/** A pickup/delivery stop, in the shape the shared {@link StopCell} renders. */
export interface LoadStop {
  /** Stop sequence number (badge). 1-based, so the last stop's order is the stop count. */
  order: number | null;
  /** Human place label — "City, State", else the stop name. */
  address: string | null;
  /** The backend's ready one-line street address ('123 Main St, Dallas, TX 75201'); null when the place has none. */
  fullAddress: string | null;
  /** Scheduled date (ISO), shown under the address. */
  scheduledDate: string | null;
}

/** What `TagBadge` needs — the list already embeds all of it. */
export interface LoadRowTag {
  uuid: string;
  name: string;
  color: string | null;
  description: string | null;
}

/** `Dallas, TX` / `Dallas` / the stop name — whichever parts the brief carries. */
export const formatWaypointPlace = (waypoint: WaypointBrief | null | undefined): string => {
  if (!waypoint) return "—";
  const place = [waypoint.city, waypoint.state].filter(Boolean).join(", ");
  return place || waypoint.name || "—";
};

/**
 * Stop numbers come straight from the brief's `order` (1-based position on the
 * load) — it replaced the old `waypoint_count`, so the badges no longer need
 * deriving. A load with intermediate stops shows the real gap, e.g. 1 → 5.
 *
 * `dateField` picks which end of the scheduled window to show: pickups are
 * quoted by when the driver may arrive (`start`), deliveries by when the
 * receiver closes (`end`, falling back to `start` when the brief carries only
 * the one date).
 */
export const toLoadStop = (
  waypoint: WaypointBrief | null | undefined,
  dateField: "start" | "end" = "start",
): LoadStop | null => {
  if (!waypoint) return null;
  const address = formatWaypointPlace(waypoint);
  const scheduledDate =
    dateField === "end"
      ? (waypoint.scheduled_end_date ?? waypoint.scheduled_start_date ?? null)
      : (waypoint.scheduled_start_date ?? null);

  return {
    order: waypoint.order ?? null,
    address: address === "—" ? null : address,
    fullAddress: waypoint.address ?? null,
    scheduledDate,
  };
};

export const toLoadRowTags = (tags: TagSummary[] | undefined): LoadRowTag[] =>
  (tags ?? []).map((tag) => ({
    uuid: tag.uuid,
    name: tag.name,
    color: tag.color ?? null,
    description: tag.description ?? null,
  }));
