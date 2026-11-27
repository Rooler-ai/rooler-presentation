/**
 * DTO → domain mapping for the loads table.
 * Keeps UI components free from API shape quirks.
 */

import type { LoadListRead } from "@/shared/api/generated/models";

import type { LoadsListResponse } from "./types";
import type { LoadRow, LoadRowDriver } from "./load";
import { toLoadRowTags, toLoadStop } from "./row-parts";
import { getEffectiveLoadStatus } from "./status-config";

export type LoadsTableQueryData = {
  rows: LoadRow[];
  pagination: {
    currentPage: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
    total: number;
  };
};

const buildStableRowId = (load: LoadListRead, rowIndex: number): string => {
  if (load.uuid) return `${load.uuid}:${rowIndex}`;
  return `loads-row:${rowIndex}`;
};

/** Primary seat first, then the co-driver — the crew order every cell assumes. */
const toRowDrivers = (load: LoadListRead): LoadRowDriver[] =>
  (load.drivers ?? [])
    .map((driver) => ({
      uuid: driver.uuid,
      name: driver.name,
      isPrimary: Boolean(driver.is_primary),
    }))
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));

export const mapApiLoadToLoadRow = (load: LoadListRead, rowIndex: number): LoadRow => {
  const drivers = toRowDrivers(load);

  return {
    id: buildStableRowId(load, rowIndex),
    uuid: load.uuid,
    internalId: load.internal_id || "",
    loadNumber: load.load_number || "",
    status: load.status || "",
    // Prefer the server's canonical board status; the fallback only covers a
    // cache entry that predates the field — there is no trip on the row to
    // derive the assigned/dispatched/enroute buckets from.
    effectiveStatus: load.effective_status || getEffectiveLoadStatus(load.status, null),
    company: load.company ?? null,

    brokerName: load.broker?.name || "",
    brokerId: load.broker?.uuid || "",

    dispatcherName: load.dispatcher?.user?.full_name || "",
    dispatcherId: load.dispatcher?.uuid || "",
    assignedTeam: load.assigned_team ?? null,

    drivers,
    driverNames: drivers.map((driver) => driver.name).join(", "),
    primaryDriverId: drivers[0]?.uuid || "",

    rate: load.rate ?? null,
    weight: load.weight ?? null,

    createdAt: load.created_at,
    updatedAt: load.updated_at,
    createdByName: load.created_by?.full_name || "",

    truckUuid: load.truck?.uuid || "",
    truckNumber: load.truck?.number || "",
    trailerUuid: load.trailer?.uuid || "",
    trailerNumber: load.trailer?.number || "",

    loadedMiles: load.loaded_miles ?? null,
    emptyMiles: load.empty_miles ?? null,
    totalMiles: load.total_miles ?? null,

    eta: load.eta ?? null,
    milesLeft: load.miles_left ?? null,
    onTime: load.on_time ?? null,

    pickup: toLoadStop(load.first_waypoint),
    delivery: toLoadStop(load.last_waypoint, "end"),

    tags: toLoadRowTags(load.tags),

    pendingStatusChange: load.pending_status_change ?? null,

    isOnHold: Boolean(load.on_hold),
  };
};

export const mapLoadsListResponseToTableData = (
  response: LoadsListResponse,
): LoadsTableQueryData => ({
  rows: response.loads.map((load, rowIndex) => mapApiLoadToLoadRow(load, rowIndex)),
  pagination: {
    currentPage: response.page,
    totalPages: response.total_pages,
    hasNext: response.has_next,
    hasPrev: response.has_prev,
    total: response.total,
  },
});
