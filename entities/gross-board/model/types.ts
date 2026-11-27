/**
 * Feature-local Gross Board Types
 *
 * Normalized non-nullable shapes used by the gross-board store and UI.
 * Generated models widen many fields with `| null` and mark `events`,
 * `total_miles`, `drivers`, etc. as optional; this normalized shape is
 * what the store layer expects when iterating over dispatcher groups.
 */

export interface GrossBoardDispatcher {
  uuid: string;
  full_name: string;
}

export interface GrossBoardDriver {
  uuid: string;
  full_name: string;
}

export interface GrossBoardTruckRef {
  uuid: string;
  truck_number: string;
}

export interface GrossBoardTrailerRef {
  uuid: string;
  trailer_number: string;
}

export interface GrossBoardLoadSummary {
  uuid: string;
  load_number: string;
}

export interface GrossBoardNoteAuthor {
  uuid: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
}

export interface GrossBoardNote {
  uuid: string;
  owner_type: string;
  owner_uuid: string;
  owner: null;
  content: string;
  created_by: GrossBoardNoteAuthor;
  created_at: string;
  updated_at: string;
}

export interface GrossBoardEvent {
  uuid: string;
  /**
   * The company the board row belongs to — the card's company mark under
   * several selected companies (a driver is the organization's; the row is a
   * company's). Absent on an optimistic insert until the response replaces it.
   */
  company?: { uuid: string; name: string } | null;
  object_type: "load" | "draft" | "event";
  primary_driver_uuid: string | null;
  secondary_driver_uuid: string | null;
  load_summary: GrossBoardLoadSummary | null;
  dispatcher_uuid: string | null;
  /* The truck/trailer stamped on the event when it was created (BAC-385) —
     the driver's assignment AS OF THEN, so a later truck swap no longer
     rewrites past board rows. Null on events the backfill could not resolve. */
  truck: GrossBoardTruckRef | null;
  trailer: GrossBoardTrailerRef | null;
  title: string | null;
  description: string | null;
  color: string | null;
  rate: number | null;
  miles: number | null;
  meta: Record<string, unknown> | null;
  start_date: string;
  end_date: string;
  notes: GrossBoardNote[];
  created_at: string;
  updated_at: string;
}

export interface GrossBoardDriverWithEvents {
  driver: GrossBoardDriver;
  co_driver: GrossBoardDriver | null;
  is_team: boolean;
  truck: GrossBoardTruckRef | null;
  trailer: GrossBoardTrailerRef | null;
  rating: number | null;
  contract_type: string | null;
  /** The contract `contract_type` describes — the driver's contract page target. */
  contract_uuid?: string | null;
  /** Backend flags contractless drivers instead of hiding them. */
  has_active_contract?: boolean;
  total_miles: number;
  total_revenue: number;
  rpm: number;
  events: GrossBoardEvent[];
}

/**
 * Who a board group belongs to: one dispatcher or one dispatch team (a load is
 * worked by a person XOR a team, BAC-384). `kind` is null only for the
 * synthetic "Unassigned" group, whose uuid is the nil uuid.
 */
export interface GrossBoardDispatch {
  kind: "dispatcher" | "team" | null;
  uuid: string;
  /** Dispatcher full name, or team name. */
  label: string;
}

export interface GrossBoardDispatcherGroup {
  /** The group's owner — prefer this over `dispatcher`, which cannot say "team". */
  dispatch?: GrossBoardDispatch | null;
  dispatcher: GrossBoardDispatcher;
  total_miles: number;
  total_revenue: number;
  rpm: number;
  drivers: GrossBoardDriverWithEvents[];
}

export interface ListGrossBoardParams {
  start_date?: string;
  end_date?: string;
  page?: number;
  limit?: number;
  dispatcher_uuid?: string | string[];
  /** Dispatch-team uuid(s) — the other half of `dispatcher_uuid`; passing both widens. */
  team_uuid?: string[];
  driver_uuid?: string | string[];
  load_number?: string;
}

export interface ListGrossBoardResponse {
  items: GrossBoardDispatcherGroup[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface CreateGrossBoardEventRequest {
  object_type: "load" | "draft" | "event";
  primary_driver_uuid: string;
  /**
   * The company the entry is written in. Omitted (the usual case) the backend
   * takes the primary driver's company — which is right for a day on that
   * driver's row, under one company or several.
   */
  company_uuid?: string;
  secondary_driver_uuid?: string | null;
  dispatcher_uuid: string;
  title?: string;
  description?: string | null;
  color?: string | null;
  rate?: number | null;
  miles?: number | null;
  meta?: Record<string, unknown> | null;
  start_date: string;
  end_date: string;
}

export interface UpdateGrossBoardEventRequest {
  object_type: "load" | "draft" | "event";
  primary_driver_uuid?: string;
  secondary_driver_uuid?: string | null;
  dispatcher_uuid?: string;
  title?: string;
  description?: string | null;
  color?: string | null;
  rate?: number | null;
  miles?: number | null;
  meta?: Record<string, unknown> | null;
  start_date?: string;
  end_date?: string;
}

export type GrossBoardEventResponse = GrossBoardEvent;

export interface GrossBoardSettings {
  uuid: string;
  /** Whose settings — they are kept per company. */
  company?: { uuid: string; name: string } | null;
  settings: GrossBoardSettingsValues;
  created_at: string;
  updated_at: string;
}

export interface GrossBoardSettingsValues {
  gross_target?: number;
  rpm_target?: number;
  [key: string]: unknown;
}

export interface UpdateGrossBoardSettingsRequest {
  settings: GrossBoardSettingsValues;
}

export interface GrossBoardStatsParams {
  start_date: string;
  end_date: string;
}

export interface GrossBoardStatsResponse {
  total_revenue: number;
  total_miles: number;
  rpm: number;
}
