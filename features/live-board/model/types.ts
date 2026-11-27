/**
 * Feature-local Live Board Types
 *
 * Normalized non-nullable shapes used by the live-board mappers, WS
 * patchers, and store helpers. Generated counterparts (LiveBoardRead,
 * AppLiveBoardSchemas*) widen many fields with `| null` and mark `drivers`,
 * `reserved_loads`, etc. as optional; this normalized shape is what the
 * reducer-style ws patchers and table mappers expect.
 */
import type { TeamSummary } from "@/entities/team";
import type { GrossBoardEvent } from "@/entities/gross-board";

export interface LiveBoardUser {
  uuid: string;
  full_name: string;
  phone: string | null;
  /**
   * BAC-407. Optional because the shared UserSummary also serves the
   * dispatcher block, where the backend always sends `null`.
   */
  secondary_phone?: string | null;
}

export type DriverContractType =
  "company_cpm" | "company_percentage" | "lease_operator" | "lease_owner" | "owner_operator";

export interface LiveBoardDriver {
  uuid: string;
  user: LiveBoardUser;
  status: string;
  is_primary: boolean;
  contract_type: DriverContractType | null;
  /** Backend flags contractless drivers instead of hiding them. */
  has_active_contract?: boolean;
  meta: string | null;
}

export type TruckMotionState = "moving" | "stopped" | "idling";

export interface LiveBoardTruck {
  uuid: string;
  truck_number: string;
  current_location: string;
  motion_state: TruckMotionState | null;
  motion_duration: number | null;
}

export interface LiveBoardTrailer {
  uuid: string;
  trailer_number: string;
}

export interface LiveBoardDispatcher {
  uuid: string;
  user: LiveBoardUser;
}

export interface LiveBoardBroker {
  uuid: string;
  name: string;
}

export interface LiveBoardPlace {
  uuid: string;
  short_address: string;
}

export interface LiveBoardLoadWaypoint {
  uuid: string;
  order: number;
  type: string;
  /** Null on drafts whose stop has no place picked yet — seen live on prod
      (2026-09-08: it took the whole board down through the mapper). */
  place: LiveBoardPlace | null;
}

export interface LiveBoardEmailAttributeGrant {
  uuid: string;
  grant_id: string;
  authenticated_email: string;
  provider: string;
}

export interface LiveBoardEmailAttributeLoad {
  uuid: string;
  load_number: string;
}

export interface LiveBoardEmailAttribute {
  uuid: string;
  nylas_thread_id: string;
  subject: string;
  custom_subject: string;
  snippet: string;
  workflow_status: string;
  load: LiveBoardEmailAttributeLoad;
  user_grant: LiveBoardEmailAttributeGrant;
  created_at: string;
  updated_at: string;
  is_associated_with_load: boolean;
  needs_attention: boolean;
  display_subject: string;
}

export interface LiveBoardLoad {
  uuid: string;
  load_number: string;
  status: string;
  broker: LiveBoardBroker;
  waypoints: LiveBoardLoadWaypoint[];
  is_team_load: boolean;
  is_lane_load: boolean;
  email_attributes: LiveBoardEmailAttribute[];
}

export interface LiveBoardWaypoint {
  uuid: string;
  type: string;
  status: string;
  place: LiveBoardPlace;
  eta: string | null;
  /**
   * The dispatcher's expected-arrival window (BAC-386), stop-local naive. The
   * board's payload carries it for the current stop (`WaypointSummary`, where
   * both are optional, as here). A window saved from this board also lands in
   * the row's `manual_eta_stamp` until the next refetch (`useSetManualEtaMutation`).
   */
  manual_eta_start?: string | null;
  manual_eta_end?: string | null;
  miles_left: number;
  on_time: boolean;
  scheduled_start_date: string;
  scheduled_end_date: string;
  scheduled_start_time: string;
  scheduled_end_time: string;
}

export interface LiveBoardReservedLoad {
  uuid: string;
  load_number: string;
  /**
   * Parked with its driver (REST / HOME / VACATION / SHOP): still in the array
   * (earliest-first, index 0 = next up) but skipped by the promoter, so it must
   * stay out of the "next up" numbering. Un-parks when the driver returns to an
   * available status. Optional — the WS `driver_state_changed` reservation
   * payload doesn't carry it.
   */
  on_hold?: boolean;
}

/**
 * Driver-initiated status change awaiting dispatcher approval. Returned by the
 * REST snapshot on every entry (nullable) and mirrored by the
 * `load_status_change_requested` WS event. `current_status` / `requested_status`
 * are waypoint/trip status strings (`pending | enroute | arrived | completed`).
 */
export interface LiveBoardPendingStatusChange {
  request_uuid: string;
  driver_uuid: string;
  co_driver_uuid: string | null;
  load_uuid: string | null;
  current_status: string;
  requested_status: string;
  requested_by: string;
  requested_at: string;
}

/**
 * The manual ETA window this session last saved from the Appointment cell, and
 * the stop it landed on (BAC-386).
 *
 * FE-only, like `route_deviation`. The board's payload DOES carry
 * `manual_eta_*` now (the BAC-386 gap is closed server-side) — but only for
 * the row's ONE current stop. The stamp covers the rest: a window the
 * dispatcher just saved on another stop, or on a load with no current stop
 * yet. Dropped on the next refetch, like every other optimistic value here.
 */
export interface LiveBoardManualEtaStamp {
  waypoint_uuid: string;
  /** The stop's own `pickup`/`dropoff` — the PU/DEL the cell prints. */
  type: string;
  manual_eta_start: string | null;
  manual_eta_end: string | null;
}

/**
 * The row's company — the driver's CURRENT company (`LiveBoardRead.company`),
 * `null` for a pool driver. `name` may be missing on a row the client built
 * from a realtime channel (the badge fills it from `me.companies`).
 */
export interface LiveBoardCompany {
  uuid: string;
  name?: string | null;
}

export interface LiveBoardEntry {
  drivers: LiveBoardDriver[];
  /**
   * See `LiveBoardCompany`. Optional: fixtures and cache entries from before
   * the multi-company backend carry none (read as "no company").
   */
  company?: LiveBoardCompany | null;
  truck: LiveBoardTruck | null;
  trailer: LiveBoardTrailer | null;
  dispatcher: LiveBoardDispatcher | null;
  /**
   * The team managing the primary driver — set instead of `dispatcher`
   * (BAC-384). Optional only so fixtures predating the field still type.
   */
  managing_team?: TeamSummary | null;
  load: LiveBoardLoad | null;
  reserved_loads: LiveBoardReservedLoad[];
  current_waypoint: LiveBoardWaypoint | null;
  display_status: string;
  updated_at: string;
  pending_status_change: LiveBoardPendingStatusChange | null;
  /**
   * FRONTEND-123: confirmed off-route (`truck_deviation` kind `off_route`),
   * cleared on `rejoined`. No REST field exists yet — the snapshot never
   * carries this key, so it's optional and only ever set by the WS patcher.
   */
  route_deviation?: boolean;
  /** See `LiveBoardManualEtaStamp` — set by the Appointment cell, never by the API. */
  manual_eta_stamp?: LiveBoardManualEtaStamp | null;
  /**
   * The driver's gross-board items (loads, drafts, events) in the requested
   * week — `GET /live-board/calendar` only, same shape and week rule as
   * `/gross-boards`; only items whose PRIMARY driver is this row's driver.
   * Optional: the `live_board_driver_changed` row carries none (the cached
   * events are kept on upsert).
   */
  events?: GrossBoardEvent[];
}

export interface LiveBoardPaginationMeta {
  total: number;
  page: number;
  limit: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
}

export interface LiveBoardListResponse extends LiveBoardPaginationMeta {
  drivers: LiveBoardEntry[];
  /** The week the rows' `events` cover (`YYYY-MM-DD`, Monday … Sunday). */
  week_start?: string;
  week_end?: string;
}

export type SortDirection = "asc" | "desc";

export interface LiveBoardListParams {
  page?: number;
  limit?: number;
  /**
   * The week of the rows' `events` (`YYYY-MM-DD`). Both or neither — neither
   * is the current Mon–Sun week by the SERVER's clock, so the board sends the
   * week it draws in its headers.
   */
  start_date?: string;
  end_date?: string;
  dispatcher_uuid?: string | string[];
  /**
   * Managing team(s) — the other half of `dispatcher_uuid`: a driver is managed
   * by a person XOR a team (BAC-384), so passing both WIDENS the result.
   */
  team_uuid?: string[];
  /** FRONTEND-127 filters — repeatable array params on `GET /live-board`. */
  driver_uuid?: string[];
  truck_uuid?: string[];
  trailer_uuid?: string[];
  broker_uuid?: string[];
  /** The driver's current load, by its own identity (BAC — live-board filters). */
  load_uuid?: string[];
  /** Place of the current load's current waypoint — where they're heading now. */
  place_uuid?: string[];
  /**
   * Whether the current load's ETA is on schedule. A driver with no current
   * load, or whose ETA has not been computed, matches neither value.
   */
  on_time?: boolean;
  contract_type?: string[];
  /** Computed display status values (same vocabulary as `STATUS_CONFIG`). */
  status?: string[];
}

export type AllowedDriverStatus =
  | "ready"
  | "re_update"
  | "hold_for_load"
  | "rest"
  | "home"
  | "vacation"
  | "shop"
  | "dispatched"
  | "enroute";

export interface ChangeLiveBoardStatusRequest {
  driver_uuid: string;
  new_status: AllowedDriverStatus;
  load_uuid?: string;
}

export interface ChangeLiveBoardStatusResponse {
  success: boolean;
  message: string;
  driver_uuid: string;
  new_status: string;
  co_driver_uuid: string | null;
}

/** @deprecated Use `ChangeLiveBoardStatusRequest`. */
export type ChangeDriverStatusRequest = ChangeLiveBoardStatusRequest;
/** @deprecated Use `ChangeLiveBoardStatusResponse`. */
export type ChangeDriverStatusResponse = ChangeLiveBoardStatusResponse;

export interface StatusCount {
  status: string;
  count: number;
}

export interface LiveBoardStatsResponse {
  status_counts: StatusCount[];
  total_drivers: number;
}
