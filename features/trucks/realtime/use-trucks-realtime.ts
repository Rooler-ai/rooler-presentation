"use client";

import { useEffect } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";

import { patchOrRefetchDetail } from "@/shared/api/query-cache-mutators";
import type { TruckRead } from "@/shared/api/generated/models";
import { realtimeEventBus } from "@/shared/realtime/event-bus";
import type { ScopeKey } from "@/shared/tenancy";

import { trucksKeys } from "../api/query-keys";

/**
 * Keeps the trucks caches of the page's scope in step with company moves
 * (doc 12 §2.16): `truck_assigned` / `truck_unassigned` on
 * `live-board:company-{id}` (the bus drops a company outside the selection)
 * and `truck_pool_entered` / `truck_pool_left` on the org channel (never
 * filtered — pool rows are listed under every selection).
 *
 * Lists are invalidated, not patched (Pattern A): a row entering a selection
 * has no known sort / page position. The board's status strip
 * (`GET /trucks/summary`) is invalidated with them, or its total and counts
 * would disagree with the rows that just came or went. The detail is patched
 * with the new company on an assign (refetched instead when it holds the "moved" 404 —
 * the unit came back into the selection), and refetched on everything else — an unassign may be
 * the first half of a transfer to a company outside the selection, whose
 * answer is the 404 that shows the "moved" state. Keys come from the page's
 * `scopeKey`; the effect re-binds when the selection changes it.
 */
export function useTrucksRealtime(scopeKey: ScopeKey | null) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!scopeKey) return;

    const refreshLists = (qc: QueryClient) => {
      void qc.invalidateQueries({ queryKey: trucksKeys.lists(scopeKey), refetchType: "active" });
      void qc.invalidateQueries({
        queryKey: trucksKeys.summaryAll(scopeKey),
        refetchType: "active",
      });
    };
    const refreshUnit = (qc: QueryClient, truckUuid: string) => {
      void qc.invalidateQueries({ queryKey: trucksKeys.detail(scopeKey, truckUuid) });
      void qc.invalidateQueries({ queryKey: trucksKeys.assignmentsAll(scopeKey, truckUuid) });
    };

    const unbind = [
      realtimeEventBus.onCompanyEvent("truck_assigned", (qc, _scope, data) => {
        refreshLists(qc);
        patchOrRefetchDetail<TruckRead>(
          qc,
          trucksKeys.detail(scopeKey, data.truck_uuid),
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
        void qc.invalidateQueries({
          queryKey: trucksKeys.assignmentsAll(scopeKey, data.truck_uuid),
        });
      }),
      realtimeEventBus.onCompanyEvent("truck_unassigned", (qc, _scope, data) => {
        refreshLists(qc);
        refreshUnit(qc, data.truck_uuid);
      }),
      realtimeEventBus.onOrgEvent("truck_pool_entered", (qc, _scope, data) => {
        refreshLists(qc);
        refreshUnit(qc, data.truck_uuid);
      }),
      realtimeEventBus.onOrgEvent("truck_pool_left", (qc, _scope, data) => {
        refreshLists(qc);
        refreshUnit(qc, data.truck_uuid);
      }),
    ];

    return () => unbind.forEach((off) => off());
  }, [scopeKey, queryClient]);
}
