"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import type { FleetMapRead } from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { realtimeEventBus } from "@/shared/realtime/event-bus";
import type {
  PhonePositionUpdatedEventData,
  TruckLocationUpdatedEventData,
} from "@/shared/realtime/types";

import { fleetMapKeys } from "../api/query-keys";
import type { ScopeKey } from "@/shared/tenancy";

import { foldCalls } from "./fold-calls";
import {
  applyPhonePositions,
  applyTruckLocations,
  removeTrucks,
  seatsAnyDriver,
} from "./fleet-map-realtime-patchers";

/*
 * Batching windows. Writes are non-sliding: the timer starts with the first
 * buffered event, so a steady stream still lands every window instead of
 * never. One flush = one cache write = one render of the list and one
 * `setData` on the map.
 *
 * - Telematics comes as one batch per ~10-minute sync; 500 ms, as on the Live
 *   Board, only folds a burst.
 * - Phone GPS sends a fix per driver every 1–2 s. A pin that moves every few
 *   seconds reads as live; every second would redraw the whole fleet for
 *   nothing. Only each driver's latest fix in the window is kept.
 */
const TRUCK_WINDOW_MS = 500;
const PHONE_WINDOW_MS = 5000;

/*
 * What the cache can't patch — a badge moving, a truck added, renumbered or
 * re-crewed — is refetched (doc §3.3–3.4; the badge rules read leave and shop
 * work orders the client never sees). A save or an import sends several
 * events in a row, so they fold into one refetch: 1.5 s after the last one,
 * and never later than 5 s after the first.
 */
const REFETCH_QUIET_MS = 1500;
const REFETCH_MAX_WAIT_MS = 5000;

/**
 * Keeps the map live (docs/tasks/fleet-map.md, Backend contract): positions patch the
 * `GET /fleet/map` cache in place (ADR 0003), every other change refetches
 * it. Mounted by the map page only — nothing else reads that cache.
 */
export function useFleetMapRealtime(scopeKey: ScopeKey): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!scopeKey) return;
    const key = fleetMapKeys.trucks(scopeKey);
    const patch = (apply: (read: FleetMapRead) => FleetMapRead) =>
      queryClient.setQueryData<FleetMapRead>(key, (read) => (read ? apply(read) : read));

    let truckBatches: { data: TruckLocationUpdatedEventData; timestamp: string | null }[] = [];
    let truckTimer: ReturnType<typeof setTimeout> | null = null;
    const flushTrucks = () => {
      truckTimer = null;
      const batches = truckBatches;
      truckBatches = [];
      patch((read) =>
        batches.reduce(
          (acc, { data, timestamp }) => applyTruckLocations(acc, data, timestamp),
          read,
        ),
      );
    };

    let phoneFixes = new Map<string, PhonePositionUpdatedEventData>();
    let phoneTimer: ReturnType<typeof setTimeout> | null = null;
    const flushPhones = () => {
      phoneTimer = null;
      const fixes = [...phoneFixes.values()];
      phoneFixes = new Map();
      patch((read) => applyPhonePositions(read, fixes));
    };

    const refetch = foldCalls(
      () => void queryClient.invalidateQueries({ queryKey: key }).catch(logger.captureException),
      { quietMs: REFETCH_QUIET_MS, maxWaitMs: REFETCH_MAX_WAIT_MS },
    );

    const unbind = [
      realtimeEventBus.onCompanyEvent(
        "truck_location_updated",
        (_qc, _scopeKey, data, _ctx, meta) => {
          truckBatches.push({ data, timestamp: meta?.timestamp ?? null });
          truckTimer ??= setTimeout(flushTrucks, TRUCK_WINDOW_MS);
        },
      ),
      realtimeEventBus.onCompanyEvent("phone_position_updated", (_qc, _scopeKey, fix) => {
        const held = phoneFixes.get(fix.driver_uuid);
        if (!held || Date.parse(fix.recorded_at) > Date.parse(held.recorded_at)) {
          phoneFixes.set(fix.driver_uuid, fix);
        }
        phoneTimer ??= setTimeout(flushPhones, PHONE_WINDOW_MS);
      }),
      // A driver's live-board state drives the badge of the truck they sit in.
      realtimeEventBus.onCompanyEvent("driver_state_changed", (_qc, _scopeKey, data) => {
        const read = queryClient.getQueryData<FleetMapRead>(key);
        if (read && seatsAnyDriver(read, [data.driver_uuid, data.co_driver_uuid])) {
          refetch.schedule();
        }
      }),
      // Anything else about a unit. A deleted truck leaves the map at once.
      realtimeEventBus.onCompanyEvent("fleet_units_changed", (_qc, _scopeKey, data) => {
        const deleted = data.units
          .filter((unit) => unit.unit_type === "truck" && unit.change === "deleted")
          .map((unit) => unit.uuid);
        patch((read) => removeTrucks(read, deleted));
        refetch.schedule();
      }),
    ];

    return () => {
      unbind.forEach((off) => off());
      if (truckTimer) clearTimeout(truckTimer);
      if (phoneTimer) clearTimeout(phoneTimer);
      refetch.cancel();
    };
  }, [scopeKey, queryClient]);
}
