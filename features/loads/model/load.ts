/**
 * Load-board domain model — one row of the loads table.
 * Transformed from the `LoadListRead` DTO via `./mappers`.
 *
 * The row carries exactly what `GET /loads` returns. BAC-318 put the audit
 * fields, the current trip's truck/trailer/miles and the live ETA back on the
 * list; anything still absent (RPM, commodity, the full trip) lives on
 * `GET /loads/{uuid}` and belongs to the detail view, not to a board column.
 */

import type { TeamSummary } from "@/entities/team";
import type { CompanySummary, PendingStatusChange } from "@/shared/api/generated/models";

import type { LoadRowTag, LoadStop } from "./row-parts";

export type { LoadRowTag, LoadStop };

/** One seat of the trip crew, flattened by the backend. */
export interface LoadRowDriver {
  uuid: string;
  name: string;
  isPrimary: boolean;
}

export interface LoadRow {
  /** Stable React row id, unique even when backend sends duplicate uuids across pages. */
  id: string;
  uuid: string;
  /** Company load id (e.g. `000021`) — always present, unlike `loadNumber`. */
  internalId: string;
  /** External broker reference; empty when the load has none. */
  loadNumber: string;
  /**
   * The load's company (`LoadListRead.company`). Shown as the Company column
   * only while the selection spans several companies; `null` only for a
   * cache entry that predates the field.
   */
  company: CompanySummary | null;
  /** Raw lifecycle column (`created | in_progress | completed | cancelled | invoiced`). */
  status: string;
  /** Canonical board status from the server; what the status column shows and the tabs filter on. */
  effectiveStatus: string;

  brokerName: string;
  brokerId: string;

  dispatcherName: string;
  dispatcherId: string;
  /** Set instead of the dispatcher when a team works the load (BAC-427). */
  assignedTeam: TeamSummary | null;

  /** Primary first, then co-drivers — the order the backend sends. */
  drivers: LoadRowDriver[];
  /** `drivers` joined for the column accessor (search/sort/export read this). */
  driverNames: string;
  primaryDriverId: string;

  rate: number | null;
  weight: number | null;

  createdAt: string;
  updatedAt: string;
  /** Who created the load; empty when the audit field is missing. */
  createdByName: string;

  /** Current trip's truck/trailer; empty when the load has no trip yet. */
  truckUuid: string;
  truckNumber: string;
  trailerUuid: string;
  trailerNumber: string;

  loadedMiles: number | null;
  /** Deadhead miles of the current trip. */
  emptyMiles: number | null;
  totalMiles: number | null;

  /** ETA to the CURRENT stop, in that stop's local time WITHOUT a timezone offset — render as-is. */
  eta: string | null;
  /** Miles remaining to the current stop. */
  milesLeft: number | null;
  /** Whether the ETA still fits the current stop's window; null whenever `eta` is null. */
  onTime: boolean | null;

  /** First stop of the route; `delivery.order` doubles as the stop count. */
  pickup: LoadStop | null;
  delivery: LoadStop | null;

  tags: LoadRowTag[];

  /** Non-null while a driver is waiting on a dispatcher decision for this load. */
  pendingStatusChange: PendingStatusChange | null;

  isOnHold: boolean;
}
