"use client";

import { useEffect } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { realtimeEventBus } from "@/shared/realtime/event-bus";
import {
  patchDetailCache,
  patchListCache,
  patchOrRefetchDetail,
  removeFromListCache,
} from "@/shared/api/query-cache-mutators";
import type { ScopeKey } from "@/shared/tenancy";
import { driversKeys } from "../api/query-keys";
import { removeDriverFromCompanyLists } from "./drivers-realtime-patchers";
import type { DriverRead as Driver } from "@/shared/api/generated/models";
import { driversKeysForSignals, driversSignalTarget } from "./drivers-safety-signal";

/** Coalesce a burst of qualification / score signals into one refetch. */
const SAFETY_DEBOUNCE_MS = 300;

/**
 * Patches the drivers caches of the page's scope from the company channel's
 * events. The keys are the page's `scopeKey` (what `useScopeKey()` returned),
 * not the bus's value: a company channel event belongs to one company, but
 * the rows live under the selection's key; the subscription follows the
 * selection through the effect deps.
 */
export function useDriversRealtime(scopeKey: ScopeKey | null) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!scopeKey) return;

    /** The driver's stints and newest-stint gate (Rehire / Assign). */
    const refreshEmployment = (qc: QueryClient, driverUuid: string) => {
      void qc.invalidateQueries({ queryKey: driversKeys.employmentsAll(scopeKey, driverUuid) });
      void qc.invalidateQueries({ queryKey: driversKeys.lastEmployment(scopeKey, driverUuid) });
    };
    const refreshLists = (qc: QueryClient) =>
      void qc.invalidateQueries({ queryKey: driversKeys.lists(scopeKey), refetchType: "active" });

    // `safety.changed` on `area: "drivers"` (qualification raised / resolved,
    // score moved): no record data, so collect the drivers seen in the window
    // and refetch the list, the summary and their details once it settles.
    const pendingDrivers = new Set<string | null>();
    let safetyTimer: ReturnType<typeof setTimeout> | null = null;
    const flushSafety = () => {
      safetyTimer = null;
      const keys = driversKeysForSignals(scopeKey, pendingDrivers);
      pendingDrivers.clear();
      keys.forEach((queryKey) => void queryClient.invalidateQueries({ queryKey }));
    };

    const unbind = [
      realtimeEventBus.onSafety("safety.changed", (_qc, _cid, event) => {
        const target = driversSignalTarget(event);
        if (target === undefined) return;
        pendingDrivers.add(target);
        if (safetyTimer !== null) clearTimeout(safetyTimer);
        safetyTimer = setTimeout(flushSafety, SAFETY_DEBOUNCE_MS);
      }),

      // 1. Driver Created
      realtimeEventBus.onCompanyEvent("driver_created", (qc) => {
        // A newly created driver is not in lists; invalidate active list queries
        void qc.invalidateQueries({
          queryKey: driversKeys.lists(scopeKey),
          refetchType: "active",
        });
      }),

      // 2. Driver Updated
      realtimeEventBus.onCompanyEvent("driver_updated", (qc, _cid, driver) => {
        // The driver now works at a company outside the page's selection: the
        // row leaves this selection's lists and the detail answers 404 (the
        // "moved" state) — never patched in. A pool driver (`company: null`)
        // is listed under every selection, so it is patched like any row.
        if (driver.company && !realtimeEventBus.isInSelection(driver.company.uuid)) {
          removeFromListCache<Driver>(
            qc,
            driversKeys.lists(scopeKey),
            (row) => row.uuid === driver.uuid,
            { listKey: "items" },
          );
          refreshLists(qc);
          void qc.invalidateQueries({ queryKey: driversKeys.detail(scopeKey, driver.uuid) });
          return;
        }

        // Update Detail query if cached — exact: its `ai-summary` sub-query
        // shares the prefix and must not be overwritten with the driver.
        patchDetailCache<Driver>(qc, driversKeys.detail(scopeKey, driver.uuid), () => driver, {
          exact: true,
        });

        // Update Driver in list queries (pages are `{ items, meta }`)
        patchListCache<Driver>(
          qc,
          driversKeys.lists(scopeKey),
          (row) => row.uuid === driver.uuid,
          // The event carries no `qualification` block: keep the one the
          // `include=qualification` list read, or the row's cells would empty.
          (row) => ({ ...driver, qualification: driver.qualification ?? row.qualification }),
          { listKey: "items" },
        );

        // Update where this driver is embedded as co-driver in detail caches
        qc.setQueriesData<Driver>(
          { queryKey: [...driversKeys.all(scopeKey), "detail"] },
          (prev) => {
            if (prev?.co_driver?.co_driver_uuid === driver.uuid) {
              return {
                ...prev,
                co_driver: {
                  co_driver_uuid: driver.uuid,
                  user: driver.user,
                },
              };
            }
            return prev;
          },
        );
      }),

      // 3. Driver State Changed
      realtimeEventBus.onCompanyEvent("driver_state_changed", (qc, _cid, data) => {
        const { driver_uuid, driver_status, co_driver_uuid } = data;

        // Update Detail if cached
        patchDetailCache<Driver>(
          qc,
          driversKeys.detail(scopeKey, driver_uuid),
          (prev) => ({
            ...prev,
            driver_status: driver_status as Driver["driver_status"],
            ...(co_driver_uuid === null ? { co_driver: null } : {}),
          }),
          { exact: true },
        );

        // Update Driver in list queries (pages are `{ items, meta }`)
        patchListCache<Driver>(
          qc,
          driversKeys.lists(scopeKey),
          (row) => row.uuid === driver_uuid,
          (row) => ({
            ...row,
            driver_status: driver_status as Driver["driver_status"],
          }),
          { listKey: "items" },
        );
      }),

      // 4. Employed at a company of the selection — the row enters its lists at
      //    an unknown sort / page position, so they refetch (Pattern A).
      realtimeEventBus.onCompanyEvent("driver_assigned", (qc, _cid, data) => {
        refreshLists(qc);
        if (realtimeEventBus.isInSelection(data.company_uuid)) {
          // Refetched instead when it holds the "moved" 404 (the driver came
          // back into the selection).
          patchOrRefetchDetail<Driver>(
            qc,
            driversKeys.detail(scopeKey, data.driver_uuid),
            (prev) => ({
              ...prev,
              // The event names no company; an empty name is filled from the
              // accessible companies by the badge.
              company: {
                uuid: data.company_uuid,
                name: prev.company?.uuid === data.company_uuid ? prev.company.name : "",
              },
            }),
          );
        }
        refreshEmployment(qc, data.driver_uuid);
      }),

      // 5. Employment ended (to the pool, or the first half of a transfer):
      //    the row leaves at once — only while it still shows this company: a
      //    transfer's `driver_assigned` refetch may have landed first — and a
      //    pool row comes back with the org event's refetch. The detail
      //    refetches — pool, new company, or the 404.
      realtimeEventBus.onCompanyEvent("driver_unassigned", (qc, _cid, data) => {
        removeDriverFromCompanyLists(qc, scopeKey, data.driver_uuid, data.company_uuid);
        void qc.invalidateQueries({ queryKey: driversKeys.detail(scopeKey, data.driver_uuid) });
        refreshEmployment(qc, data.driver_uuid);
      }),

      // 6. The pool changed — its rows are part of every selection's list.
      realtimeEventBus.onOrgEvent("driver_pool_entered", (qc, _cid, data) => {
        refreshLists(qc);
        void qc.invalidateQueries({ queryKey: driversKeys.detail(scopeKey, data.driver_uuid) });
      }),
      realtimeEventBus.onOrgEvent("driver_pool_left", (qc, _cid, data) => {
        refreshLists(qc);
        void qc.invalidateQueries({ queryKey: driversKeys.detail(scopeKey, data.driver_uuid) });
      }),
    ];

    return () => {
      unbind.forEach((fn) => fn());
      if (safetyTimer !== null) clearTimeout(safetyTimer);
    };
  }, [scopeKey, queryClient]);
}
