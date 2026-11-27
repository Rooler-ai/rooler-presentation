/**
 * Realtime event types (Centrifugo).
 *
 * Two envelope discriminators by channel family — see docs/guides/realtime.md:
 *  - Ops channels (live-board / tracking / gross-board / edi `…:company-{uuid}`,
 *    and the organization's `live-board:org-{id}` pool channel) → { event_type, data }
 *    — `CompanyUpdateEventMap` / `OrgUpdateEventMap`. The channel's company is
 *    the handler's `ctx.id`, not a payload field (assignment events also carry
 *    `company_uuid`).
 *  - Inbox channels (notifications / chat) → { type, …payload }
 *  - `ai:user-{id}` → { event_type, data } + envelope meta (`AIStreamEventMap`)
 */

import type {
  ChannelRead,
  MessageRead,
  TenderReferencesRead,
  TenderWaypointRead,
} from "@/shared/api/generated/models";
import type { DriverCreatedEventData, DriverUpdatedEventData } from "./driver-events";

export type { DriverCreatedEventData, DriverUpdatedEventData } from "./driver-events";
export { getDriverEventUuid } from "./driver-events";

// =============================================================================
// OPS CHANNELS — `{ event_type, data }`
// =============================================================================

export interface DriverReference {
  driver_uuid: string;
  co_driver_uuid: string | null;
}

export interface LoadReference {
  load_uuid: string;
  load_number: string;
  waypoints?: Array<{
    waypoint_uuid: string;
    order: number;
    waypoint_type: string;
    place: {
      uuid: string;
      short_address: string;
    };
  }>;
}

export interface ReservedLoadReference {
  load_uuid: string;
  load_number: string;
}

export interface TripReference {
  trip_uuid: string;
}

export interface WaypointReference {
  waypoint_uuid: string;
  waypoint_status: string;
  waypoint_type?: string | null;
  place_short_address?: string | null;
  scheduled_start_date?: string | null;
  scheduled_end_date?: string | null;
  scheduled_start_time?: string | null;
  scheduled_end_time?: string | null;
}

// --- live-board:company-{id} ---

export interface DriverStateChangedEventData {
  driver_uuid: string;
  co_driver_uuid: string | null;
  driver_status: string;
  display_status: string;
  load: LoadReference | null;
  trip: TripReference | null;
  current_waypoint: WaypointReference | null;
  reserved_load_data: ReservedLoadReference | null;
}

export interface LoadStateChangedEventData {
  load: LoadReference;
  status: string;
  display_status: string | null;
  trip: TripReference | null;
  current_waypoint: WaypointReference | null;
  drivers: DriverReference;
}

export interface TripStateChangedEventData {
  trip: TripReference;
  status: string;
  display_status: string | null;
  load: LoadReference | null;
  drivers: DriverReference;
}

export interface WaypointStateChangedEventData {
  waypoint_uuid: string;
  load_uuid: string;
  status: string;
  drivers: DriverReference;
}

export interface LoadCurrentWaypointChangedEventData {
  load_uuid: string;
  current_waypoint: WaypointReference | null;
  drivers: DriverReference;
}

/**
 * Driver-initiated status change awaiting dispatcher approval. Sets the row's
 * pending badge. Same shape as the REST `pending_status_change` field, so the
 * patcher can drop it straight onto the entry.
 */
export interface LoadStatusChangeRequestedEventData {
  request_uuid: string;
  driver_uuid: string;
  co_driver_uuid: string | null;
  load_uuid: string | null;
  current_status: string;
  requested_status: string;
  requested_by: string;
  requested_at: string;
}

export type StatusChangeResolveReason =
  "approved" | "rejected" | "expired" | "cancelled" | "superseded";

/** Closes a pending request (any reason). Clears the row's badge — see patcher. */
export interface LoadStatusChangeResolvedEventData {
  request_uuid: string;
  driver_uuid: string;
  co_driver_uuid: string | null;
  load_uuid: string | null;
  reason: StatusChangeResolveReason;
  resolved_by: string | null;
}

// --- tracking:company-{id} ---

export interface TruckLocationReference {
  truck_uuid: string;
  truck_number: string;
  current_lat: number | null;
  current_long: number | null;
  current_location: string | null;
  /** Telematics speed, km/h. */
  speed_kph?: number | null;
  /** Degrees clockwise from north; the last known value while parked. */
  heading?: number | null;
  motion_state: string | null;
  motion_duration: number | null;
}

export interface WaypointETAReference {
  load: LoadReference;
  waypoint_uuid: string;
  eta: string | null;
  /**
   * The dispatcher's expected-arrival window (BAC-386). `_end` is what the
   * backend anchors `on_time` on (falling back to `scheduled_end`); `_start` is
   * display-only. Both null → exactly the pre-feature behaviour, and the
   * tracked `eta` keeps arriving either way — show the window first when set.
   */
  manual_eta_start: string | null;
  manual_eta_end: string | null;
  miles_left: number | null;
  on_time: boolean | null;
}

export interface TruckLocationUpdatedEventData {
  trucks: TruckLocationReference[];
  sync_duration_seconds: number;
  provider: string;
}

export interface WaypointETAUpdatedEventData {
  waypoints: WaypointETAReference[];
  trucks_with_waypoints: number;
}

/**
 * One phone-GPS fix, fanned out as it lands (`docs/guides/load-map-layers.md`).
 * Same `deviation_state` vocabulary as `GET /trips/{uuid}/positions`, so a live
 * point and a historical one colour identically on the map.
 *
 * Keyed by `trip_route_uuid` — the *route* version, not the trip. Nothing on
 * `GET /trips/{uuid}/route` hands that id back, so a consumer that knows only
 * a trip has to match on `driver_uuid` instead.
 */
export interface PhonePositionUpdatedEventData {
  driver_uuid: string;
  trip_route_uuid: string;
  lat: number;
  lon: number;
  /** km/h — the backend converts the phone's m/s once, on receipt. */
  speed: number | null;
  /**
   * Degrees clockwise from north, or null when the device had none — the same
   * field `TrailPoint.heading` carries on the REST trail
   * (`docs/guides/load-map-layers.md`). Kept through onto the appended fix: it is
   * the device's own compass, which is the only usable answer when the truck
   * is stopped and two consecutive fixes give no bearing to derive one from.
   */
  heading: number | null;
  recorded_at: string;
  progress_fraction: number | null;
  /**
   * Metres from the dispatched line. Null = not computed, never zero — and
   * never a number to decide "off route" with: the threshold is road-class
   * dependent (100 m in a city, 800 m on a motorway). That is what
   * `deviation_state` is for.
   */
  lateral_m: number | null;
  /** `on_route` | `drifting` | `off_route` | `rerouted`, or null when not computed. */
  deviation_state: string | null;
  /**
   * `deadhead` | `loaded` | null (trip has no waypoints). Computed against the
   * same boundary as `GET /trips/{uuid}/positions`, so a live fix and the
   * refetched trail can no longer disagree about which leg a point is on.
   */
  leg: string | null;
  eta: string | null;
  on_time: boolean | null;
  on_target: boolean | null;
}

/**
 * A save touched trucks or trailers in a way the fleet map shows, other than
 * position: added, deleted, renumbered, status, a driver seated or taken off,
 * a shop check-in (docs/tasks/fleet-map.md, Backend contract). One message per save.
 * Informational — the consumer refetches; `change` only allows a shortcut.
 */
export interface FleetUnitsChangedEventData {
  units: {
    unit_type: "truck" | "trailer";
    uuid: string;
    number: string;
    /** The strongest change when a unit changed in several ways. */
    change: "created" | "updated" | "deleted" | "driver_changed" | "shop_changed";
  }[];
  /** More than 100 units changed (a bulk import): `units` is cut short. */
  truncated: boolean;
}

/**
 * `kind` values on `truck_deviation`:
 * - `off_route` — confirmed deviation
 * - `rejoined` — back on the line; clear the warning
 * - `drifting` / `deviation_suppressed` — near the threshold or inside a
 *   whitelisted truck stop/yard. **No alarm.**
 * - `reroute_requested` — considering options; nothing has changed yet
 * - `reroute_applied` — a new route went live, so the drawn planned line is
 *   stale. The event carries no geometry: this is a refetch trigger.
 * - `reroute_proposed` / `reroute_rejected` — `suggest` mode's approval loop
 * - `speeding` — this fix passed the posted limit (`speed_kph`/`limit_kph`
 *   are populated only here). Phone-tracked trucks only; telematics never
 *   sends it.
 *
 * ELD-tracked trucks emit every kind but `speeding` too (backend 2026-10-12).
 * A truck driving to its pickup is no longer flagged off route: alerts start
 * once the truck has been on its dispatched line.
 */
export interface TruckDeviationEventData {
  driver_uuid: string;
  trip_route_uuid: string;
  kind: string;
  detail: string | null;
  /** The alert carries its own position, so it can be pinned without
      correlating against the position stream by driver. */
  lat: number | null;
  lon: number | null;
  lateral_m: number | null;
  progress_fraction: number | null;
  speed_kph?: number | null;
  limit_kph?: number | null;
}

/**
 * A trip's fuel plan changed (`tracking:company-{id}`): a re-plan went live
 * (`status: "active"`) or is waiting for a dispatcher (`status: "proposed"`,
 * `suggest` mode only). Carries `trip_uuid`, so it is matched on the trip —
 * not on the driver like the position stream. A refetch trigger for
 * `GET /trips/{uuid}/fuel-plan`; the summary fields are for a notification,
 * not a cache patch.
 */
export interface FuelPlanChangedEventData {
  trip_uuid: string;
  trip_route_uuid: string;
  fuel_plan_uuid: string;
  driver_uuid: string | null;
  status: "active" | "proposed";
  /** `missed_stop` | `low_fuel` | `unplanned_fuel` | `reroute` | `route_approved` | `route_changed` | `dispatcher_save`. */
  reason: string;
  /** A human sentence from the backend. */
  detail: string | null;
  stops_count: number;
  total_cost: number;
  start_route_miles: number;
}

/**
 * Row-level change on the live board (backend "FE-driver-realtime", emitted
 * since 2026-09-04 alongside `driver_updated` on driver writes and on
 * membership changes such as a contract deactivating): `remove` drops the
 * driver's row everywhere, `upsert` carries the FULL board row — the same
 * shape as one element of `GET /live-board`'s `drivers[]`. Typed `unknown`
 * here because that row shape is the live-board feature's own normalized
 * model; `features/live-board` narrows and defaults it.
 */
export interface LiveBoardDriverChangedEventData {
  action: "upsert" | "remove";
  driver_uuid: string;
  driver_status?: string;
  entry?: unknown;
}

// --- gross-board:company-{id} (no backend publisher wired yet) ---

export interface GrossBoardChangedEventData {
  [key: string]: unknown;
}

// --- edi:company-{id} — EDI's own namespace, permission-gated on edi_transaction:read.
// Not live-board:company-{id}; envelope shape matches. See docs/guides/edi.md.

/**
 * A 204 landed, or a tender's decision was made. `status` narrows further on
 * `edi_tender_decided`: `accepted` | `declined` | `countered` | `expired`
 * (the last also fires from the backend's expiry sweep, with nobody having
 * clicked anything). The payload carries enough to render a row — prepend/
 * patch in place rather than just invalidating.
 */
export interface EdiTenderEventData {
  tender_uuid: string;
  shipment_id: string;
  status: string;
  purpose: string;
  revision: number;
  respond_by?: string | null;
  /** Flat on the events — the REST `partner` object is not sent here. */
  partner_uuid?: string | null;
  partner_name?: string | null;
  /**
   * The tender preview, identical to `GET /edi/tenders/{uuid}` — the events
   * stopped carrying their own summary (`stop_count`, `pickup_city`,
   * `dropoff_city`, `total_weight`) so there is one shape to build against.
   * The inbox row shows none of it (the list response has no preview either),
   * but it is typed so a future row that wants it does not re-derive the shape.
   *
   * `load_uuid` and `warnings` are not carried, the same as REST. The set is
   * pinned by a backend test, so it cannot drift silently.
   */
  scac?: string | null;
  payment_method?: string | null;
  weight?: number | null;
  references?: TenderReferencesRead | null;
  waypoints?: TenderWaypointRead[];
}

/** An outbound document hit a terminal failure — the Centrifugo twin of the Novu notification. */
export interface EdiDocumentFailedEventData {
  transaction_uuid: string;
  document_type: string;
  shipment_id?: string | null;
  partner_name?: string | null;
  load_uuid?: string | null;
  problems?: string[];
}

/**
 * A document entered the ledger — an inbound one arrived, or an outbound one
 * was accepted by Orderful. Prepend the row; without this the ledger only
 * changes on a manual refresh. The three Orderful-mirrored tracks are null
 * on an outbound create (not polled yet) — render "pending", not "unknown".
 */
export interface EdiTransactionCreatedEventData {
  transaction_uuid: string;
  direction: string;
  transaction_type: string;
  stream: string;
  business_number?: string | null;
  orderful_transaction_id?: string | null;
  processing_status: string;
  validation_status?: string | null;
  delivery_status?: string | null;
  acknowledgment_status?: string | null;
  partner_uuid?: string | null;
  partner_name?: string | null;
  load_uuid?: string | null;
  changed?: string[];
}

/**
 * The reconcile sweep found one or more status tracks had moved. `changed`
 * names which of `validation` / `delivery` / `acknowledgment` are present in
 * this payload (`processing` is ours and never appears — it doesn't come
 * from the sweep) — patch only those cells rather than redrawing the row.
 * Fires unprompted from a background poll; a poll that finds nothing
 * publishes nothing, so silence is not a signal the sweep stopped.
 */
export interface EdiTransactionUpdatedEventData {
  transaction_uuid: string;
  direction: string;
  transaction_type: string;
  validation_status?: string | null;
  delivery_status?: string | null;
  acknowledgment_status?: string | null;
  changed: string[];
}

// --- live-board:company-{id} — company assignment (doc 12 §2.16) ---
// Assign = `*_pool_left` (org) + `*_assigned` (company); unassign =
// `*_unassigned` (company) + `*_pool_entered` (org); transfer =
// `*_unassigned` on A + `*_assigned` on B with NOTHING on the org channel —
// so no handler may assume a pool event precedes an assignment. A driver
// assign / unassign / transfer publishes ONLY these typed events (no
// `driver_updated`, no `live_board_driver_changed`). Dates are date-only
// `YYYY-MM-DD`. Field names come from the backend doc table (no spec models
// for events) — re-check against the generated client if one appears.

/** A truck joined `company_uuid` (an assign out of the pool, or the B half of a transfer). */
export interface TruckAssignedEventData {
  truck_uuid: string;
  truck_number: string;
  company_uuid: string;
  started_on: string;
}

/** A truck left `company_uuid` (to the pool, or the A half of a transfer). */
export interface TruckUnassignedEventData {
  truck_uuid: string;
  truck_number: string;
  company_uuid: string;
  ended_on: string;
}

export interface TrailerAssignedEventData {
  trailer_uuid: string;
  trailer_number: string;
  company_uuid: string;
  started_on: string;
}

export interface TrailerUnassignedEventData {
  trailer_uuid: string;
  trailer_number: string;
  company_uuid: string;
  ended_on: string;
}

/** A driver's employment in `company_uuid` started (the driver row carries no number). */
export interface DriverAssignedEventData {
  driver_uuid: string;
  company_uuid: string;
  started_on: string;
}

/** A driver's employment in `company_uuid` ended — the board / drivers list drop the row. */
export interface DriverUnassignedEventData {
  driver_uuid: string;
  company_uuid: string;
  ended_on: string;
}

/**
 * Combined ops event_type → data map. Channel family is derived from the
 * event_type prefix in the dispatcher; consumers subscribe by event_type only.
 */
export type CompanyUpdateEventMap = {
  // live-board
  driver_created: DriverCreatedEventData;
  driver_updated: DriverUpdatedEventData;
  driver_state_changed: DriverStateChangedEventData;
  live_board_driver_changed: LiveBoardDriverChangedEventData;
  load_state_changed: LoadStateChangedEventData;
  trip_state_changed: TripStateChangedEventData;
  waypoint_state_changed: WaypointStateChangedEventData;
  load_current_waypoint_changed: LoadCurrentWaypointChangedEventData;
  load_status_change_requested: LoadStatusChangeRequestedEventData;
  load_status_change_resolved: LoadStatusChangeResolvedEventData;
  // live-board — company assignment (doc 12 §2.16)
  truck_assigned: TruckAssignedEventData;
  truck_unassigned: TruckUnassignedEventData;
  trailer_assigned: TrailerAssignedEventData;
  trailer_unassigned: TrailerUnassignedEventData;
  driver_assigned: DriverAssignedEventData;
  driver_unassigned: DriverUnassignedEventData;
  // tracking
  truck_location_updated: TruckLocationUpdatedEventData;
  waypoint_eta_updated: WaypointETAUpdatedEventData;
  phone_position_updated: PhonePositionUpdatedEventData;
  truck_deviation: TruckDeviationEventData;
  fuel_plan_changed: FuelPlanChangedEventData;
  fleet_units_changed: FleetUnitsChangedEventData;
  // gross-board
  gross_board_changed: GrossBoardChangedEventData;
  // edi (edi:company-{id} — own namespace, permission-gated)
  edi_tender_received: EdiTenderEventData;
  edi_tender_decided: EdiTenderEventData;
  edi_document_failed: EdiDocumentFailedEventData;
  edi_transaction_created: EdiTransactionCreatedEventData;
  edi_transaction_updated: EdiTransactionUpdatedEventData;
};

// =============================================================================
// ORG CHANNEL — `live-board:org-{id}`, `{ event_type, data }`
// =============================================================================

/**
 * The organization's pool (units with no company). These payloads NEVER carry
 * a company: a pool row is `company: null` under every selection. The org
 * channel also carries a pool driver's `driver_updated` and pool trucks'
 * `truck_location_updated` — those reach `onCompanyEvent` handlers through the
 * bus fallback, not this map.
 */
export interface TruckPoolEventData {
  truck_uuid: string;
  truck_number: string;
}

export interface TrailerPoolEventData {
  trailer_uuid: string;
  trailer_number: string;
}

export interface DriverPoolEventData {
  driver_uuid: string;
}

/**
 * An invitation into the organization was accepted (BAC-453): the invitee is
 * now a member, with the invitation's role and companies granted.
 */
export interface MemberInvitationAcceptedEventData {
  invitation_uuid: string;
  user_uuid: string;
}

/** `live-board:org-{id}` event_type → data map (subscribe with `onOrgEvent`). */
export type OrgUpdateEventMap = {
  truck_pool_entered: TruckPoolEventData;
  truck_pool_left: TruckPoolEventData;
  trailer_pool_entered: TrailerPoolEventData;
  trailer_pool_left: TrailerPoolEventData;
  driver_pool_entered: DriverPoolEventData;
  driver_pool_left: DriverPoolEventData;
  member_invitation_accepted: MemberInvitationAcceptedEventData;
};

// =============================================================================
// INBOX CHANNELS — `{ type, …payload }`
// =============================================================================

// --- notifications:user-{id} ---

/**
 * A message landed in one of the account's Telegram chats (BAC-402). The
 * publication also carries `message_text`, `sender_id`, `sender_name`,
 * `is_media` and `reply_to_message_id`, which nothing here reads — the rows
 * come from `get-messages`, so the text never has to cross this channel.
 */
export interface TelegramNotification {
  type: "telegram_message";
  chat_id?: number;
  chat_title?: string | null;
  sender_username?: string | null;
  timestamp?: string;
  attribute?: { uuid?: string; workflow_status?: string };
  /** The new message's id — lets the open chat skip a fetch for a row it already holds. */
  message_id?: number | null;
  /** Null for a client restored through the service's auto-reconnect path. */
  session_uuid?: string | null;
  /**
   * The same value as `session_uuid` — the account is a connection row now.
   * Not routed on yet: the backend does not publish this event (BAC-402).
   */
  connection_uuid?: string | null;
  /** The account's own message, sent from another device: refresh the chat, no unread. */
  out?: boolean;
}

export interface EmailContactReference {
  email: string;
  name?: string | null;
}

export interface EmailMessageCreatedData {
  message_id: string;
  thread_id: string;
  subject?: string | null;
  from?: EmailContactReference[];
  snippet?: string | null;
  content_preview?: string;
  unread: boolean;
  has_attachments: boolean;
  message?: string;
  body_available?: boolean;
  truncated?: boolean;
}

export interface EmailMessageCreatedNotification {
  type: "message_created" | "message_created_truncated";
  grant_uuid?: string;
  email_account?: string;
  provider?: string;
  data: EmailMessageCreatedData;
}

export interface EmailGrantUpdatedData {
  grant_uuid: string;
  authenticated_email: string;
  provider: string;
  state: string;
  reauthenticated?: boolean;
  message?: string;
}

export interface EmailGrantDeletedData {
  grant_uuid: string;
  authenticated_email: string;
  provider: string;
  state: "revoked";
  message?: string;
}

export interface EmailGrantExpiredData {
  grant_uuid: string;
  authenticated_email: string;
  provider: string;
  /** Was `"expired"` before the integrations move; the backend now says `"error"`. */
  state: "error";
  message?: string;
  action_required?: "reconnect_account";
  reconnect_url?: string;
}

export interface EmailGrantNotification {
  type: "grant_updated" | "grant_deleted" | "grant_expired";
  data: EmailGrantUpdatedData | EmailGrantDeletedData | EmailGrantExpiredData;
}

export interface EmailAttributePropagatedData {
  uuid: string;
  nylas_thread_id?: string;
  subject?: string;
  custom_subject?: string;
  snippet?: string;
  workflow_status?: string;
  created_at?: string;
  updated_at?: string;
  grant?: unknown;
  load?: unknown;
}

export interface EmailAttributePropagatedNotification {
  type: "email_attribute_propagated";
  data: EmailAttributePropagatedData;
}

/** BAC-321: an email-watchdog rule fetched a statement and staged it as an
 * import run (`uploaded`) — flat payload on the personal channel. */
export interface ImportRunStagedNotification {
  type: "import_run_staged";
  run_uuid: string;
  kind: string;
  filename: string;
  rule: string;
  message: string;
}

/**
 * Feature access of a company changed (ADR 0005 §4): a kill switch, a rollout,
 * a manual grant, a plan change. Fired to every member's personal channel for
 * any accessible company; acted on for every company present in the auth/me
 * cache whatever `?company=` selects — `GET /auth/me/features?company_uuid=`
 * is refetched for it and that company's block patched
 * (`shared/feature-access`) — and ignored for unknown ones. `company_id` is
 * the company uuid, the same value as `companies[].uuid`.
 */
export interface CompanyFeaturesChangedNotification {
  type: "company.features_changed";
  company_id: string;
}

/**
 * BAC-523: what `GET /announcements/active` answers for this user may have
 * changed — an announcement in their audience was published, edited or
 * withdrawn, or its window opened or closed (a minute tick on the backend).
 * No content on purpose: `features/announcements` asks the read again.
 */
export interface AnnouncementChangedNotification {
  type: "announcement.changed";
}

/**
 * Mail security scanned an inbound message in enforce mode and it is not clean
 * (docs/guides/cyber_sec/mail-security-frontend.md §1 "Realtime"). Arrives a
 * few seconds after `message_created`; no generated type — typed by hand.
 * `features/email` patches the message's `security` in place.
 */
export interface MailSecurityVerdictData {
  /** The verdict uuid (`MessageSecurity.verdict_uuid`). */
  uuid: string;
  /** The provider message id (`MessageResponse.id`). */
  message_id: string;
  /** caution | suspicious | malicious */
  level: string;
  categories?: string[];
  /** none | label | spam | block */
  action_taken?: string;
  /** false = the action did not apply (e.g. a provider error) */
  enforced?: boolean;
}

export interface MailSecurityVerdictNotification {
  type: "mail_security_verdict";
  /** The mailbox connection uuid (`EmailGrant.uuid`). */
  grant_uuid: string;
  data: MailSecurityVerdictData;
}

/**
 * BAC-528: a member of the support team wrote in one of this person's PostHog
 * Support tickets (a PostHog workflow → the backend's webhook → here). No
 * message content on purpose: `features/support-chat` reads the thread again
 * through PostHog. `message_id` / `created_at` are what the workflow passed
 * along and may be missing.
 */
export interface SupportMessageReceivedNotification {
  type: "support.message_received";
  /** The PostHog Support ticket id — the same id the conversations SDK uses. */
  ticket_id: string;
  message_id: string | null;
  created_at: string | null;
}

/** BAC-528: one of this person's support tickets changed status (e.g. it was resolved). */
export interface SupportTicketStatusChangedNotification {
  type: "support.ticket_status_changed";
  ticket_id: string;
  old_status: string | null;
  new_status: string | null;
}

export type NotificationEventMap = {
  "announcement.changed": AnnouncementChangedNotification;
  "company.features_changed": CompanyFeaturesChangedNotification;
  telegram_message: TelegramNotification;
  message_created: EmailMessageCreatedNotification;
  message_created_truncated: EmailMessageCreatedNotification;
  grant_updated: EmailGrantNotification;
  grant_deleted: EmailGrantNotification;
  grant_expired: EmailGrantNotification;
  email_attribute_propagated: EmailAttributePropagatedNotification;
  import_run_staged: ImportRunStagedNotification;
  mail_security_verdict: MailSecurityVerdictNotification;
  "support.message_received": SupportMessageReceivedNotification;
  "support.ticket_status_changed": SupportTicketStatusChangedNotification;
};

// --- chat:user-{id} ---

export interface ChatUserRef {
  uuid: string;
  full_name?: string;
}

/**
 * Fields on every chat event.
 *
 * `company_uuid` is the important one (BAC-335 A1): the stream is per USER but
 * every cache is per COMPANY, so someone employed by two companies receives
 * events for both. A handler must DROP what belongs to another company rather
 * than file it into the company currently on screen.
 */
export interface ChatEventBase {
  company_uuid: string;
  channel_uuid: string;
}

export interface ChatNewMessage extends ChatEventBase {
  type: "new_message";
  /** Ready-made list-row caption ("Photo"/"Video"/file name/text). */
  preview?: string;
  /** Authoritative per-user unread counter — ASSIGN it, never increment. */
  unread_count?: number;
  message: MessageRead;
}
export interface ChatMessageEdited extends ChatEventBase {
  type: "message_edited";
  message: MessageRead;
}
export interface ChatMessageDeleted extends ChatEventBase {
  type: "message_deleted";
  message_uuid: string;
}
/**
 * The embedded `channel` on every participant/channel event is serialized
 * WITHOUT per-user enrichment: `unread_count` is always 0 and `last_message`
 * always null. Merge identity fields only — never replace a cached list row
 * with it.
 */
export interface ChatParticipantAdded extends ChatEventBase {
  type: "participant_added";
  channel: ChannelRead;
  /**
   * Absent when the event actually means "channel created" — confirmed by the
   * backend (BAC-335 A4): creating a channel fans `participant_added` out to
   * everyone on it.
   */
  added_user?: ChatUserRef;
}
export interface ChatParticipantRemoved extends ChatEventBase {
  type: "participant_removed";
  channel: ChannelRead;
  /** Fanned out to the removed user too — compare against the current user. */
  removed_user?: ChatUserRef;
}
export interface ChatParticipantLeft extends ChatEventBase {
  type: "participant_left";
  channel: ChannelRead;
  user?: ChatUserRef;
}
export interface ChatChannelUpdated extends ChatEventBase {
  type: "channel_updated";
  channel: ChannelRead;
}
export interface ChatChannelDeleted extends ChatEventBase {
  type: "channel_deleted";
}
export interface ChatMessagesRead extends ChatEventBase {
  type: "messages_read";
  reader_uuid: string;
  message_uuids: string[];
  unread_count?: number;
}
export interface ChatChannelRead extends ChatEventBase {
  type: "channel_read";
  reader_uuid: string;
  /**
   * What the reader just read, so the thread can be patched instead of
   * refetched (BAC-335 A2). Empty together with `truncated`.
   */
  message_uuids?: string[];
  /** How many messages the read covered — informational; `message_uuids` is what to patch with. */
  read_count?: number;
  /** Past ~500 messages in one call the list is dropped rather than shortened — refetch instead. */
  truncated?: boolean;
  unread_count?: number;
}

export type ChatEventMap = {
  new_message: ChatNewMessage;
  message_edited: ChatMessageEdited;
  message_deleted: ChatMessageDeleted;
  participant_added: ChatParticipantAdded;
  participant_removed: ChatParticipantRemoved;
  participant_left: ChatParticipantLeft;
  channel_updated: ChatChannelUpdated;
  channel_deleted: ChatChannelDeleted;
  messages_read: ChatMessagesRead;
  channel_read: ChatChannelRead;
};

// =============================================================================
// AI CHANNEL — `ai:user-{id}` — deep-agent stream. Envelope is
// `{ event_type, timestamp, conversation_uuid, run_uuid, seq, data }` — a
// SEPARATE shape from ops/inbox: conversation_uuid/run_uuid/seq live on the
// envelope, not inside `data`. onAi() hands handlers `data` (typed by
// event_type below) plus that envelope metadata as a 4th `meta` argument —
// see event-bus.ts. This channel is shared with the *old* `/ai/*` chat agent
// at the transport level, but deep-agent-api.md's event_type values (the
// `ai.` dotted form) are this feature's own; every publication still carries
// conversation_uuid, so filter by that, never by assuming the agent.
// See docs/guides/deep-agent-api.md §4.
// =============================================================================

export interface AIRunStartedEventData {
  model: string;
}

export interface AITokenEventData {
  delta: string;
}

/** Reasoning models' "thinking" text — never part of the reply; shown only in debug mode. */
export interface AIReasoningEventData {
  delta: string;
}

/** Agent graph node transition (`started`/`finished`) — a progress signal, not content. */
export interface AIStepEventData {
  node: string;
  status: string;
}

export interface AIToolCallEventData {
  tool: string;
  tool_call_id?: string | null;
  args?: Record<string, unknown>;
}

export interface AIToolResultEventData {
  tool: string;
  tool_call_id: string;
  content: unknown;
}

/** MCP-sourced tool result also worth rendering as generated UI/code — not terminal, a run may emit several. */
export interface AIArtifactGeneratedEventData {
  title?: string | null;
  code: string;
  language?: string | null;
  source_tool?: string | null;
}

/** Run paused for human approval (HITL) — terminal for this stream; see `/deep-ai/.../pending`. */
export interface AIActionPendingEventData {
  pending_uuid: string;
  actions: unknown;
  /** Tool name → the standing approvals it may get (`always` / `session`); missing or empty: neither. */
  allow_options?: Record<string, string[]>;
}

/**
 * A scheduled agent run reported to the person's inbox (docs/guides/ai-autonomy.md).
 * Not part of a chat run: no `run_uuid` / `seq`.
 */
export interface AIInboxItemEventData {
  uuid: string;
  /** `notify` · `question` · `review`. */
  kind: string;
  title: string;
  body?: string;
  conversation_uuid?: string | null;
  pending_uuid?: string | null;
  trigger?: { uuid: string; name: string } | null;
}

/**
 * The assistant's task list for multi-step work — the WHOLE list each time (not a diff).
 * Part of the run's `seq`. Its tool (`write_todos`) is not shown as a tool card.
 */
export interface AITodosEventData {
  todos: { content: string; status: string }[];
}

/**
 * A gated call ran without a card — the person allowed the tool earlier and the
 * backend's checks passed. `run_uuid` and `tool_call_id` are null on voice; in chat
 * `tool_call_id` matches `ai.tool_call` / `ai.tool_result`.
 */
export interface AIActionAutoApprovedEventData {
  tool: string;
  summary: string;
  tool_call_id?: string | null;
}

/** The real new assistant message uuid lands here — `regenerate`'s 202 response never carries one. */
export interface AIRunCompletedEventData {
  message_uuid: string;
  content: string;
}

export interface AIRunErrorEventData {
  message: string;
}

/** Stopped by `POST .../runs/{run_uuid}/cancel`; `chars` is the partial reply length kept. */
export interface AIRunCancelledEventData {
  chars: number;
}

/** A paused run continued after a HITL decision; new stream events follow, ending in a real terminal event. */
export interface AIRunResumedEventData {
  decision: string;
}

/** Auto-title landed — first exchange only, if the conversation had none. */
export interface AIConversationTitledEventData {
  title: string;
}

/**
 * A change the voice agent proposed (`ai.voice.action.pending`) — the same payload as
 * `GET /ai/voice/actions/pending`. Not part of a chat run: no `run_uuid`/`seq` to keep.
 */
export interface AIVoiceActionPendingEventData {
  action_id: string;
  actions: { tool: string; summary: string }[];
  /** `voice_or_tap`: a spoken yes or the button; `tap`: the button only. */
  confirm: string;
  status?: string;
}

/**
 * event_type → data map. Every run emits exactly one of run.completed /
 * run.error / run.cancelled / action.pending — that's the stop condition per
 * run_uuid (token/tool_call/tool_result/artifact.generated can repeat).
 */
export type AIStreamEventMap = {
  "ai.run.started": AIRunStartedEventData;
  "ai.token": AITokenEventData;
  // Both count in the run's `seq`: an unhandled one reads as a gap and the
  // reply is dropped into "degraded" mid-stream (2026-09-28).
  "ai.reasoning": AIReasoningEventData;
  "ai.step": AIStepEventData;
  "ai.tool_call": AIToolCallEventData;
  "ai.tool_result": AIToolResultEventData;
  "ai.artifact.generated": AIArtifactGeneratedEventData;
  "ai.action.pending": AIActionPendingEventData;
  "ai.action.auto_approved": AIActionAutoApprovedEventData;
  "ai.todos": AITodosEventData;
  "ai.inbox.item": AIInboxItemEventData;
  "ai.run.completed": AIRunCompletedEventData;
  "ai.run.error": AIRunErrorEventData;
  "ai.run.cancelled": AIRunCancelledEventData;
  "ai.run.resumed": AIRunResumedEventData;
  "ai.conversation.titled": AIConversationTitledEventData;
  "ai.voice.action.pending": AIVoiceActionPendingEventData;
};

/** The envelope fields every `ai:` publication carries alongside `data` — passed to handlers as `meta`. */
export interface AIStreamMeta {
  conversation_uuid: string;
  run_uuid: string;
  /** Per-run monotonic — detect a gap/reorder after a reconnect. */
  seq: number;
  timestamp: string;
}

// --- hiring:company-{id} ---

/**
 * `hiring.changed` — a refetch signal the backend publishes after commit on
 * `hiring:company-{id}` (granted with `hiring_case:read`; backend
 * `app/realtime/hiring.py`). It says what changed, never how: the entity, its
 * uuid, the case it belongs to and the activity kind — no names, phones or
 * results. More than 50 changes in one commit arrive as one signal with
 * `entity: "hiring"`, no uuids and `kind: "hiring.bulk_changed"` — "refetch
 * what you show". The kind of a record behind a stricter permission than
 * `hiring_case:read` is collapsed to `<family>.changed`.
 */
export interface HiringChangedSignal {
  type: "hiring.changed";
  entity: string;
  uuid: string | null;
  case_uuid: string | null;
  kind: string;
  at: string;
}

export type HiringEventMap = {
  "hiring.changed": HiringChangedSignal;
};

// =============================================================================
// SAFETY CHANNEL — `safety:company-{id}` — `{ type: "safety.changed", … }`, a
// flat body like the inbox channels. A refetch signal only: no record data, one
// message per changed record (or one per area with `kind = "safety.bulk_changed"`
// when a commit touches more than 50 records). The server subscribes office
// users holding `inspection:read`, `dataqs:read`, `compliance:read`,
// `claim:read`, `fleet_insurance:read` or `safety_event:read`; the client never
// subscribes itself. Area `insurance` carries the fleet-insurance changes. Off until the backend sets
// `REALTIME_SAFETY_CHANNEL=true`. See docs/guides/safety/handoff/00 and README.
// =============================================================================

/** Which Safety board a change belongs to — what `useSafetyRealtime` invalidates by. */
export type SafetyChangedArea =
  | "inspections"
  | "violations"
  | "crashes"
  | "disputes"
  | "compliance"
  | "claims"
  | "incident_files"
  | "legal_hold"
  | "summary"
  | "events"
  /** Safety › Pay decisions (handoff safety 11): `pay_decision.proposed | decided | reopened | reversed | superseded`. */
  | "pay_decisions"
  /**
   * Safety › Tickets and License holds (handoff safety 14): `citation.created | updated |
   * result_recorded`, `conviction_notice.requested | signed`, `license_action.reported |
   * reinstated`, `cdl_disqualification.flagged | decided | reinstated`.
   */
  | "citations"
  /** Fleet insurance — notices, usage reports, documents, the FMCSA liability watch (no Safety board). */
  | "insurance"
  /**
   * A driver's qualification or safety score (`entity: "driver"`, `uuid` = the
   * driver): `driver_safety_score.changed`, `driver.qualification_changed`. No
   * Safety board — the Drivers list and the score caches refetch it.
   */
  | "drivers";

export interface SafetyChangedEvent {
  type: "safety.changed";
  area: SafetyChangedArea;
  /** The changed row's table-level name (`inspection`, `claim_payment`, …). */
  entity: string | null;
  /** The changed record; null on a bulk change. */
  uuid: string | null;
  /** The domain-event key (`inspection.confirmed`, `dataq.drafted`, `safety.bulk_changed`, …). */
  kind: string;
  /** ISO timestamp of the commit. */
  at: string;
  claim_uuid: string | null;
  incident_file_uuid: string | null;
  crash_uuid: string | null;
  inspection_uuid: string | null;
}

export type SafetyEventMap = {
  "safety.changed": SafetyChangedEvent;
};

// =============================================================================
// FLEET CHANNEL — `fleet:company-{id}` — `{ type: "document_slots.changed", … }`,
// a flat body like the safety channel. A "refetch the Documents tab" signal: no
// file name, dates or contents. The server subscribes office users holding
// `truck:read` or `trailer:read` (never drivers); the client never subscribes
// itself. Off until the backend sets `REALTIME_FLEET_CHANNEL=true` (after the
// Centrifugo `fleet` namespace is declared). Contract: the backend's
// docs/realtime/centrifugo-contract.md, "Fleet".
// =============================================================================

export interface DocumentSlotsChangedEvent {
  type: "document_slots.changed";
  /** Whose file it is — a truck, the trailer hooked to it, or a driver. */
  owner: "truck" | "trailer" | "driver";
  owner_uuid: string;
  /** The slot; null for Other files, and for a driver's restricted slot (refetch the tab). */
  slot_code: string | null;
  /** Null for a driver's restricted slot. */
  file_uuid: string | null;
  /** `read` = a date reading finished (dates found or not). */
  kind: "uploaded" | "assigned" | "dates_changed" | "reading" | "read";
  /** ISO timestamp. */
  at: string;
}

export type FleetEventMap = {
  "document_slots.changed": DocumentSlotsChangedEvent;
};

// =============================================================================
// CLIENT-SIDE CHANNELS — subscribed by the page, not by the connection token
// (`useChannelSubscription`, `shared/realtime/channels.ts`). Their bodies never
// pass through the event bus, so there is no event map: the subscriber narrows
// `unknown` with the guard below.
//
// ROAD ALERTS — `tracking:load-{uuid}` / `tracking:truck-{uuid}` —
// `{ type: "road_alert", … }`: the row of `GET /tracking/road-warnings` minus
// `truck_profile`, `is_default_truck`, `shown`, `spoken` and `is_mock` — merge
// by `uuid` and keep those REST fields of a row already cached. `recorded_at`
// arrives as `…+00:00` here and `…Z` over REST: compare as dates. Not pushed:
// simulator alerts, resends, anything recorded >5 min before it arrived — hence
// the refetch on resubscribe. Contract: the backend's
// docs/realtime/centrifugo-contract.md, "Road alerts".
// =============================================================================

export interface RoadAlertEvent {
  type: "road_alert";
  /** The REST row's uuid. */
  uuid: string;
  trip_uuid: string;
  /** Null on an empty trip. */
  load_uuid: string | null;
  truck_uuid: string | null;
  driver_uuid: string | null;
  /** One hazard: its rows share the key and move through `status`. */
  warning_key: string;
  /** Free-form: `truckRestriction`, `railwayCrossing`, `roadSign`, `schoolZone`, … */
  kind: string;
  /** `AHEAD` → `REACHED` → `PASSED`; typed loosely, as the backend does. */
  status: string;
  is_critical: boolean;
  /** ISO timestamp. */
  recorded_at: string;
  latitude: number;
  longitude: number;
  distance_m: number | null;
  /** Free-form, e.g. `{ restriction: "height", limit_cm: 381 }`. */
  details: Record<string, unknown> | null;
}

/**
 * Narrows a client-side publication to a road alert. Checks what a merge
 * relies on (the discriminator, the row id, the grouping key); everything else
 * is read defensively by the UI, as with the REST row.
 */
export const isRoadAlertEvent = (data: unknown): data is RoadAlertEvent => {
  if (typeof data !== "object" || data === null) return false;
  const body = data as Record<string, unknown>;
  return (
    body.type === "road_alert" &&
    typeof body.uuid === "string" &&
    typeof body.warning_key === "string"
  );
};
