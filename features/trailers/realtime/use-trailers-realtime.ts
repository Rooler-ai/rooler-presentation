"use client";

import { useEffect } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";

import { patchOrRefetchDetail } from "@/shared/api/query-cache-mutators";
import type { TrailerRead } from "@/shared/api/generated/models";
import { realtimeEventBus } from "@/shared/realtime/event-bus";
import type { ScopeKey } from "@/shared/tenancy";

import { trailersKeys } from "../api/query-keys";

/**
 * Keeps the trailers caches of the page's scope in step with company moves
 * (doc 12 §2.16): `trailer_assigned` / `trailer_unassigned` on
 * `live-board:company-{id}` (the bus drops a company outside the selection)
 * and `trailer_pool_entered` / `trailer_pool_left` on the org channel (never
 * filtered — pool rows are listed under every selection).
 *
 * Lists are invalidated, not patched (Pattern A): a row entering a selection
 * has no known sort / page position. The detail is patched with the new
 * company on an assign (refetched instead when it holds the "moved" 404 —
 * the unit came back into the selection), and refetched on everything else — an unassign may be
 * the first half of a transfer to a company outside the selection, whose
 * answer is the 404 that shows the "moved" state. Keys come from the page's
 * `scopeKey`; the effect re-binds when the selection changes it.
 */
export function useTrailersRealtime(scopeKey: ScopeKey | null) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!scopeKey) return;

    const refreshLists = (qc: QueryClient) => {
      void qc.invalidateQueries({ queryKey: trailersKeys.lists(scopeKey), refetchType: "active" });
      // The board's tab counts are over the filtered set, pool included.
      void qc.invalidateQueries({ queryKey: trailersKeys.sub(scopeKey, "summary") });
    };
    const refreshUnit = (qc: QueryClient, trailerUuid: string) => {
      void qc.invalidateQueries({ queryKey: trailersKeys.detail(scopeKey, trailerUuid) });
      void qc.invalidateQueries({ queryKey: trailersKeys.assignmentsAll(scopeKey, trailerUuid) });
    };

    const unbind = [
      realtimeEventBus.onCompanyEvent("trailer_assigned", (qc, _scope, data) => {
        refreshLists(qc);
        patchOrRefetchDetail<TrailerRead>(
          qc,
          trailersKeys.detail(scopeKey, data.trailer_uuid),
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
          queryKey: trailersKeys.assignmentsAll(scopeKey, data.trailer_uuid),
        });
      }),
      realtimeEventBus.onCompanyEvent("trailer_unassigned", (qc, _scope, data) => {
        refreshLists(qc);
        refreshUnit(qc, data.trailer_uuid);
      }),
      realtimeEventBus.onOrgEvent("trailer_pool_entered", (qc, _scope, data) => {
        refreshLists(qc);
        refreshUnit(qc, data.trailer_uuid);
      }),
      realtimeEventBus.onOrgEvent("trailer_pool_left", (qc, _scope, data) => {
        refreshLists(qc);
        refreshUnit(qc, data.trailer_uuid);
      }),
    ];

    return () => unbind.forEach((off) => off());
  }, [scopeKey, queryClient]);
}
