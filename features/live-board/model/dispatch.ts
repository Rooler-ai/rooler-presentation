/**
 * Live-board domain model — one row of the live board table (Dispatch).
 * Transformed from `LiveBoardEntry` DTO via `./mappers`.
 */
import type { TeamSummary } from "@/entities/team";
import type { GrossBoardEvent } from "@/entities/gross-board";

import type { LiveBoardCompany } from "./types";

export interface Waypoint {
  uuid: string;
  placeUuid?: string;
  shortAddress: string;
  type?: string;
  order: number;
}

export interface ReservedLoad {
  uuid: string;
  loadNumber: string;
  /** Parked queue entry — rendered greyed and excluded from "next up" numbering. */
  onHold: boolean;
}

/**
 * One driver on the row as its own link target (FRONTEND-126): the combined
 * `drivers` string is display-only — a team row must link each name to its
 * own driver page, not send both to the primary's.
 */
export interface DriverRef {
  uuid: string;
  name: string;
}

/** Row-facing view of a pending driver-initiated status change (mapped from DTO). */
export interface PendingStatusChange {
  requestUuid: string;
  driverUuid: string;
  coDriverUuid: string | null;
  loadUuid: string | null;
  currentStatus: string;
  requestedStatus: string;
  requestedBy: string;
  requestedAt: string;
}

export interface Dispatch {
  id: string;
  /** The driver's current company; `null` = pool ("Unassigned" in the Company column). */
  company: LiveBoardCompany | null;
  loadNumber: string;
  loadId: string;
  drivers: string;
  /** Same order as the `drivers` string — one entry per name in it. */
  driverRefs: DriverRef[];
  driversPhone: string;
  primaryDriverId: string;
  primaryDriverContractType: string | null;
  /** false → driver has no active contract (render the "No contract" pill). */
  primaryDriverHasContract: boolean;
  /** Raw driver `meta` blobs — the no-load Origin/Delivery note lives inside (see `driver-meta.ts`). */
  primaryDriverMeta: string | null;
  coDriverId: string | null;
  coDriverContractType: string | null;
  coDriverMeta: string | null;
  truckNumber: string;
  truckId: string;
  truckMotionState: "moving" | "stopped" | "idling" | null;
  truckMotionDuration: number | null;
  trailerNumber: string;
  trailerId: string;
  /** The person's name, or `"<team> (team)"` — what sheet mode prints and "Group by dispatcher" folds on. */
  dispatcherName: string;
  /** For the dispatcher link in the board cell; empty when the row has none. */
  dispatcherUuid: string;
  /** Set instead of a person when a team manages the row (BAC-384); the grid cell draws its avatars. */
  managingTeam: TeamSummary | null;
  status: string;
  /** Current stop's appointment: the manual ETA window when set, else the schedule. */
  appointment: string;
  /** Raw manual window (BAC-386) — seeds the Appointment editor; null when unset. */
  manualEtaStart: string | null;
  manualEtaEnd: string | null;
  originDelivery: string;
  waypoints: Waypoint[];
  currentLocation: string;
  eta: string;
  milesLeft: number;
  onTime: boolean;
  currentWaypointStatus?: string;
  currentWaypointType?: string;
  currentWaypointUuid?: string;
  isTeamLoad: boolean;
  isLaneLoad: boolean;
  reservedLoads: ReservedLoad[];
  /** Non-null while a driver status change awaits dispatcher approval. */
  pendingStatusChange: PendingStatusChange | null;
  /** True while this row's truck is confirmed off route (FRONTEND-123). */
  routeDeviation: boolean;
  /** The driver's gross-board items in the board's week — the week column's cards. */
  weekEvents: GrossBoardEvent[];
}
