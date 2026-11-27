import type { RoadWarningRead } from "@/shared/api/generated/models";
import type { RoadAlertEvent } from "@/shared/realtime/types";

/**
 * One road alert row: a single transition of one hazard the driver app's
 * navigator warned about (a low bridge, a weight limit, a rail crossing…).
 *
 * The REST row (`GET /tracking/road-warnings`) and the live message
 * (`road_alert` on `tracking:load-…` / `tracking:truck-…`) are the same record
 * under one `uuid`; the message lacks what only the list knows. Those fields
 * are optional here — `undefined` means "not known yet", never "false".
 */
export interface RoadAlertRow {
  uuid: string;
  trip_uuid: string;
  /** Null on an empty trip. */
  load_uuid: string | null;
  truck_uuid: string | null;
  driver_uuid: string | null;
  /** The hazard's id: its AHEAD → REACHED → PASSED rows share it. */
  warning_key: string;
  /** Free-form on the backend (`truckRestriction`, `railwayCrossing`, …). */
  kind: string;
  /** `AHEAD` | `REACHED` | `PASSED`, typed loosely as the backend does. */
  status: string;
  is_critical: boolean;
  recorded_at: string;
  /** The truck's position at the transition; null when the row carries none. */
  latitude: number | null;
  longitude: number | null;
  /** Metres to the hazard; null on PASSED. */
  distance_m: number | null;
  /** Free-form, e.g. `{ restriction: "height", limit_cm: 381 }`. */
  details: Record<string, unknown> | null;
  /** REST only: what the navigator judged the hazard against (metric). */
  truck_profile?: Record<string, unknown> | null;
  /** REST only: the phone used a stand-in truck, not this one. */
  is_default_truck?: boolean;
}

export type RoadAlertStage = "AHEAD" | "REACHED" | "PASSED";

/** The stages in the order a hazard moves through them. */
export const ROAD_ALERT_STAGES: readonly RoadAlertStage[] = ["AHEAD", "REACHED", "PASSED"];

/** Which record's alerts a list shows: a load's, or everything from a truck. */
export interface RoadAlertOwner {
  type: "load" | "truck";
  uuid: string;
}

const finiteOrNull = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

const stringOrNull = (value: unknown): string | null =>
  typeof value === "string" && value ? value : null;

const recordOrNull = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

/** What the REST row and the live message share, read defensively. */
const commonFields = (source: RoadWarningRead | RoadAlertEvent) => ({
  uuid: source.uuid,
  trip_uuid: typeof source.trip_uuid === "string" ? source.trip_uuid : "",
  load_uuid: stringOrNull(source.load_uuid),
  truck_uuid: stringOrNull(source.truck_uuid),
  driver_uuid: stringOrNull(source.driver_uuid),
  warning_key: source.warning_key,
  kind: typeof source.kind === "string" ? source.kind : "",
  status: typeof source.status === "string" ? source.status : "",
  is_critical: source.is_critical === true,
  recorded_at: typeof source.recorded_at === "string" ? source.recorded_at : "",
  latitude: finiteOrNull(source.latitude),
  longitude: finiteOrNull(source.longitude),
  distance_m: finiteOrNull(source.distance_m),
  details: recordOrNull(source.details),
});

/** A row of `GET /tracking/road-warnings`. */
export const roadAlertFromRest = (row: RoadWarningRead): RoadAlertRow => ({
  ...commonFields(row),
  truck_profile: recordOrNull(row.truck_profile),
  is_default_truck: row.is_default_truck === true,
});

/**
 * A live `road_alert` message. `truck_profile` and `is_default_truck` are left
 * out (not set to a guess), so merging it over a cached REST row keeps them.
 */
export const roadAlertFromEvent = (event: RoadAlertEvent): RoadAlertRow => commonFields(event);

/**
 * What the list owes a live row once it is merged in:
 *
 * - `now` — a read of the list is in flight. It may have been taken before
 *   this row was stored and would replace the cache without it when it lands,
 *   so it is restarted (the row is already stored: the backend publishes after
 *   the commit).
 * - `soon` — the row is new to the list, so its REST-only fields
 *   (`is_default_truck`, `truck_profile`) are not known: read them shortly,
 *   debounced so a burst costs one request.
 * - `none` — a message for a row the list already holds.
 */
export const roadAlertLiveFollowUp = (
  rows: readonly RoadAlertRow[],
  uuid: string,
  listIsFetching: boolean,
): "now" | "soon" | "none" =>
  listIsFetching ? "now" : rows.some((row) => row.uuid === uuid) ? "none" : "soon";

/** Milliseconds of an ISO timestamp; 0 when unreadable, so such a row sorts oldest. */
export const roadAlertTime = (row: Pick<RoadAlertRow, "recorded_at">): number => {
  const time = Date.parse(row.recorded_at);
  return Number.isNaN(time) ? 0 : time;
};

/**
 * Rows, with `incoming` merged in by `uuid` — a message for a row the list
 * already holds is the same record, so its REST-only fields survive. A new row
 * goes first (the list is newest first); grouping does not rely on the order.
 */
export const mergeRoadAlertRows = (
  rows: readonly RoadAlertRow[],
  incoming: RoadAlertRow,
): RoadAlertRow[] => {
  const index = rows.findIndex((row) => row.uuid === incoming.uuid);
  if (index === -1) return [incoming, ...rows];

  const merged = { ...rows[index]!, ...incoming };
  const next = [...rows];
  next[index] = merged;
  return next;
};
