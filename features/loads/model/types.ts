/**
 * Feature-local Load Types
 *
 * Normalized non-nullable shapes used by the loads UI, hooks, and
 * cross-feature widgets (create-load-page, calendar). Generated
 * LoadRead/AppEntitiesSchemasLoadWaypointSummary widen many fields
 * with `| null` and drop computed flags (is_team_load, is_lane_load,
 * is_dispatched, is_started, is_active) into optional. Keeping the
 * normalized shapes feature-local preserves existing render code.
 */

import type { TeamSummary } from "@/entities/team";
import type {
  CompanySummary,
  LoadListRead,
  LoadTripType,
  VehicleProfileRead,
} from "@/shared/api/generated/models";

export interface LoadBroker {
  uuid: string;
  name: string;
}

export interface UserReference {
  uuid: string;
  full_name: string;
}

export interface LoadDispatcher {
  uuid: string;
  user: UserReference;
}

export interface TripTruck {
  uuid: string;
  truck_number: string;
  motion_state: string | null;
  current_location: string | null;
  current_lat: number | null;
  current_long: number | null;
  /**
   * **km/h** (BAC-338). We asked for mph and the
   * backend shipped km/h on purpose: the ELD feed stores mph and the driver
   * app stores km/h, and publishing them under one name unconverted would have
   * under-reported every ELD truck by 1.6×. Convert on the way to the screen —
   * `formatSpeedFromKph` does it.
   */
  speed_kph: number | null;
  /**
   * When the reading was taken — **not** when it arrived. Telematics refreshes
   * on a ~10-minute beat, so this is routinely minutes old; at highway speed
   * nine minutes is about ten miles, and the pin is not where the truck is.
   *
   * `null` means the feed gave no timestamp: the position is real, its age
   * unknown. Render that as unknown, never as live.
   */
  position_at: string | null;
}

export interface TripTrailer {
  uuid: string;
  trailer_number: string;
}

export interface TripDriver {
  uuid: string;
  name: string;
  is_primary: boolean;
}

export interface WaypointPlace {
  uuid: string;
  name: string;
  street1: string;
  street2: string | null;
  city: string;
  state: string;
  postal_code: string;
  phone: string | null;
  email: string | null;
  full_address: string;
  display_name: string;
  latitude: string | null;
  longitude: string | null;
}

export type WaypointType = "pickup" | "dropoff";

export type WaypointStatus = "pending" | "enroute" | "arrived" | "completed" | "skipped";

export interface Waypoint {
  uuid: string;
  type: WaypointType;
  order: number;
  waypoint_status: WaypointStatus;
  /** Trip this stop belongs to (BAC-293, derived from segment ranges);
      absent/null resolves to the load's current trip. */
  trip_uuid?: string | null;
  place: WaypointPlace | null;
  scheduled_start_date: string | null;
  scheduled_start_time: string | null;
  scheduled_end_date: string | null;
  scheduled_end_time: string | null;
  eta: string | null;
  /** Dispatcher-set expected-arrival window (BAC-386) — `_end` is what `on_time`
      is judged against, `_start` is display-only. Both stop-local naive. */
  manual_eta_start?: string | null;
  manual_eta_end?: string | null;
  miles_left: number | null;
  arrived_at: string | null;
  departed_at: string | null;
  completed_at: string | null;
  /* Present on the raw WaypointRead payload (getLoadDetail passes it through);
     optional so list-endpoints that omit them stay assignable. */
  check_in?: string | null;
  check_out?: string | null;
  /** The stop's own instructions from the rate confirmation — free text, line breaks and all. */
  special_instructions?: string | null;
  /** Why the stop was late (`driver | shipper | breakdown | dispatch | other`), set by a
      dispatcher once the stop has `arrived_at` — see `model/late-reason.ts`. */
  late_reason?: string | null;
  late_reason_note?: string | null;
}

export interface LoadTrip {
  uuid: string;
  /** Human-facing trip id, e.g. `000042`. Optional until every trip is backfilled. */
  internal_id?: string | null;
  trip_status: string;
  dispatched: boolean;
  started: boolean;
  truck: TripTruck | null;
  trailer: TripTrailer | null;
  drivers: TripDriver[];
  deadhead_miles: number | null;
  loaded_miles: number | null;
  total_miles: number | null;
  /** Per-trip gross for percentage pay (BAC-432); null only when the load had no rate. */
  gross_amount: string | null;
  /**
   * The truck + trailer as the ONE vehicle the route was planned for (and the
   * driver app's navigator warns against): the taller and wider of the two,
   * lengths and axles added. American units. Null with no truck; any field
   * null when not recorded. Detail endpoint only.
   */
  vehicle_profile?: VehicleProfileRead | null;
}

/**
 * Open driver-initiated status-change request awaiting dispatcher approval —
 * on every load endpoint since c2bb79b (same schema class as the live board's
 * field). At most one pending request per load (DB partial unique index), so a
 * single nullable object, never a list. `current_status` / `requested_status`
 * are waypoint/trip status strings; `requested_at` feeds a "waiting N min"
 * hint — requests expire server-side after 30 minutes.
 */
export interface LoadPendingStatusChange {
  request_uuid: string;
  driver_uuid: string;
  co_driver_uuid: string | null;
  load_uuid: string | null;
  current_status: string;
  requested_status: string;
  requested_by: string;
  requested_at: string;
}

export type LoadStatusEnum = "created" | "in_progress" | "completed" | "cancelled";

export type LoadStatus = LoadStatusEnum | string;

export type TripStatus = string;

export interface Load {
  uuid: string;
  internal_id: string;
  load_number: string;
  commodity: string;
  weight: number;
  rate: number;
  /** Free text from the rate confirmation — one string, line breaks and all. */
  special_instructions?: string | null;
  color: string;
  on_hold: boolean;
  /** Why it was parked. The backend clears it when `on_hold` goes false. */
  hold_reason?: string | null;
  /** Set server-side when parked. */
  held_at?: string | null;
  current_waypoint_uuid: string | null;
  status: LoadStatus;
  /** Canonical board status derived server-side from status + trip.trip_status. */
  effective_status: string;
  broker: LoadBroker | null;
  /** The company the load belongs to (`LoadRead.company`) — its tasks, managers and units are that company's. */
  company?: CompanySummary | null;
  dispatcher: LoadDispatcher | null;
  /** The team working the load — mutually exclusive with `dispatcher` (BAC-384). */
  assigned_team: TeamSummary | null;
  trip: LoadTrip | null;
  /** ALL trips of the load, oldest first (BAC-293) — detail endpoint only. */
  trips?: LoadTrip[];
  waypoints: Waypoint[];
  /** `null` for a load nobody created through the app (an import, a seed, an EDI tender). */
  created_by: UserReference | null;
  updated_by: UserReference | null;
  meta: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
  total_miles: number;
  calculated_rpm: number;
  /** `LoadRead.trip_type` — a fact of the load, despite the name: one way, or back to the origin. */
  trip_type?: LoadTripType | null;
  is_dispatched: boolean;
  is_started: boolean;
  is_active: boolean;
  is_team_load: boolean;
  is_lane_load: boolean;
  /**
   * The load is frozen: a settled settlement snapshotted its rate and miles, an
   * invoice told a factor a number that must stay true, or both. Every write to
   * the load, its trips and its stops answers 409 — there is no override.
   *
   * **Detail responses only.** `GET /loads` always reports `false`, because
   * resolving locks for a whole board would cost the page render — so never
   * drive a list column or a greyed-out row off this. Board rows stay enabled
   * and let the 409 explain itself.
   */
  is_locked?: boolean;
  /**
   * What is holding it, one entry per lock — **all** of them have to clear
   * before the load moves again. Detail responses only, like `is_locked`, and
   * always empty when that is false.
   *
   * `is_locked` is the truth; this is the explanation. An empty array on a
   * locked load means the lookup failed, **not** that nothing holds it — keep
   * the padlock and drop the reason. Never infer "unlocked" from it.
   */
  lock_owners?: LockOwner[];
  /** Nullable, always present on reads; `null` when nothing is open. */
  pending_status_change?: LoadPendingStatusChange | null;
}

/**
 * One lock on the load, and what clears it.
 *
 * The same three facts the 409 uses to build its sentence, returned up front so
 * the UI can say *why* before the user attempts an edit — and send them to the
 * screen that actually clears it, which differs per owner: a hold is released
 * on the load, a settlement on the payroll screen, an invoice on the AR batch.
 */
export interface LockOwner {
  /**
   * `hold` — someone parked the load; `settlement` — a finalised driver
   * payroll statement; `invoice` — an AR line that has gone out. Bills lock on
   * their own rail and can never hold a load, so `bill` does not appear here.
   * Read as an open string: an unknown kind still renders its `remedy`.
   */
  kind: string;
  /**
   * The owner's human number — **for display**. Null when the owner has none
   * yet (an invoice posted but not numbered); show `kind` alone, never "".
   */
  ref?: string | null;
  /** What clears this lock, already written for an operator. */
  remedy: string;
  /**
   * The id the remedy's endpoint takes — **for calling**, and not always the
   * object `ref` names: `hold` → this load, `settlement` → the driver payroll
   * line, `invoice` → the AR **batch**, not the invoice line. Null when it
   * could not be resolved; fall back to showing `ref` as text.
   */
  uuid?: string | null;
  /**
   * What the remedy needs. Use it to choose between offering the action and
   * naming who to ask — **not** a security boundary; the endpoint checks again.
   */
  permission: string;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
}

/**
 * `GET /loads` — the list returns `LoadListRead`, a row shape, not `Load`.
 * Everything the row omits (trip, waypoints, miles, RPM, commodity, timestamps)
 * is on `GET /loads/{uuid}` only.
 */
export interface LoadsListResponse extends PaginationMeta {
  loads: LoadListRead[];
}

export type SortDirection = "asc" | "desc";

/**
 * Exactly what `GET /loads` accepts (`LoadsGetLoadsParams`). Scoping is done
 * through the querykit `filters` JSON — there are no per-entity query params
 * (`driver_uuid`, `broker_uuid`, …); the server ignores them, so a caller that
 * sends one silently gets the whole board back. Build the clause with
 * `buildLoadTabFilter` / `buildLoadDriverFilter`, both gated on `query-config`.
 */
export interface LoadsListParams {
  page?: number;
  limit?: number;
  search?: string | null;
  /** Unified sort clauses ("field:dir,field2:dir"), same engine as `filters`. */
  sort?: string | null;
  /** Unified server-side filters JSON (from query-config driven UI). */
  filters?: string | null;
  /** Comma-separated extras to embed. Only `folders` today — costs a query per page. */
  include?: string | null;
}

export interface WaypointCreate {
  place_uuid: string;
  type: "pickup" | "dropoff";
  scheduled_start_date?: string | null;
  scheduled_start_time?: string | null;
  scheduled_end_date?: string | null;
  scheduled_end_time?: string | null;
  /** The stop's own handling rules — shown behind the info glyph on the Trip tab. */
  special_instructions?: string | null;
}

export interface CreateLoadRequest {
  load_number?: string | null;
  commodity?: string | null;
  /** Rules for the whole load — the Load info tab's "Special Instructions" band. */
  special_instructions?: string | null;
  weight?: number | null;
  rate?: number | null;
  status?: LoadStatus;
  primary_driver_uuid?: string | null;
  broker_uuid?: string | null;
  waypoints?: WaypointCreate[];
  meta?: Record<string, unknown> | null;
  /**
   * The company the load (and its trip and stops) is created in — inside the
   * `load_data` JSON (`LoadCreate.company_uuid`). Required under several
   * selected companies, omitted under one (`withCompanyUuid`).
   */
  company_uuid?: string;
}

export interface CreateLoadAutoRequest {
  broker_uuid: string;
  /**
   * The endpoint also takes a `load_number` that overrides what the document
   * says. Nothing sends it: the extraction reads the number off the rate
   * confirmation, which is the point of this path.
   */
  driver_uuid?: string | null;
  /** Same rule as `CreateLoadRequest.company_uuid` — a multipart form field here. */
  company_uuid?: string;
}

export interface UpdateLoadRequest {
  load_number?: string;
  /** `null` clears it — the API refuses an empty string. */
  commodity?: string | null;
  /** `null` clears it — both are optional on a load, as the generated `LoadUpdate` has it. */
  weight?: number | null;
  rate?: number | null;
  on_hold?: boolean;
  /** Only read alongside `on_hold: true`; cleared server-side when it goes false. */
  hold_reason?: string | null;
  /**
   * Only meaningful alongside `on_hold: true`. Freezes the load and its stops
   * against ALL edits until the hold is lifted — a dispute or legal hold, not
   * the everyday "parked so we can fix it" case.
   */
  should_lock?: boolean;
  current_waypoint_uuid?: string | null;
  broker_uuid?: string;
  /** Never both in one request — `PATCH /loads` rejects it (explainer #174 §4). */
  dispatcher_uuid?: string | null;
  assigned_team_uuid?: string | null;
  is_team_load?: boolean;
  is_lane_load?: boolean;
  meta?: Record<string, unknown>;
}

export type ChangeStatusValue = "completed" | "cancelled";

export interface ChangeLoadStatusRequest {
  status: ChangeStatusValue;
}

export interface ChangeLoadStatusResponse {
  success: boolean;
  message: string;
  old_status: string;
  new_status: string;
  load: Load;
}

export interface CreateLoadAutoTelegramRequest {
  session_uuid: string;
  chat_id: string;
  message_ids: number[];
  load_number: string;
  broker_uuid: string;
  driver_uuid?: string;
  /** Same rule as `CreateLoadRequest.company_uuid`. */
  company_uuid?: string;
}

export interface CreateLoadAutoTelegramResponse {
  success: boolean;
  message: string;
  task_id: string;
}
