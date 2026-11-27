"use client";

import { useEffect, useRef } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { realtimeEventBus } from "@/shared/realtime/event-bus";
import type { ScopeKey } from "@/shared/tenancy";
import { loadsKeys } from "../api/query-keys";

/**
 * Debounce window (ms) — when many events arrive in rapid succession
 * (e.g. bulk status update), we coalesce into a single invalidation.
 */
const DEBOUNCE_MS = 300;

export interface UseLoadsRealtimeOptions {
  /**
   * Hold invalidation without dropping events — e.g. while the load-details
   * page is in edit mode, where a background refetch would rebase the visible
   * `load` under the user's unsaved forms. Events arriving while paused set a
   * pending flag; flipping back to `false` flushes one invalidation.
   */
  paused?: boolean;
}

/**
 * `scopeKey` is the page's `useScopeKey()`: every event invalidates the loads
 * root of the current org + company selection, not the company uuid the event
 * was published for — that uuid is a company, keys are scope keys.
 */
export const useLoadsRealtime = (
  scopeKey: ScopeKey,
  { paused = false }: UseLoadsRealtimeOptions = {},
): void => {
  const queryClient = useQueryClient();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pausedRef = useRef(paused);
  const pendingWhilePausedRef = useRef(false);

  useEffect(() => {
    pausedRef.current = paused;
    if (!paused && pendingWhilePausedRef.current) {
      pendingWhilePausedRef.current = false;
      void queryClient.invalidateQueries({ queryKey: loadsKeys.all(scopeKey) });
    }
  }, [paused, scopeKey, queryClient]);

  useEffect(() => {
    const scheduleInvalidation = (qc: QueryClient) => {
      if (pausedRef.current) {
        pendingWhilePausedRef.current = true;
        return;
      }
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        // The pause may have started while the debounce timer was pending.
        if (pausedRef.current) {
          pendingWhilePausedRef.current = true;
          return;
        }
        void qc.invalidateQueries({
          queryKey: loadsKeys.all(scopeKey),
        });
      }, DEBOUNCE_MS);
    };

    const handleUpdate = (qc: QueryClient) => {
      scheduleInvalidation(qc);
    };

    const unbind = [
      realtimeEventBus.onCompanyEvent("load_state_changed", handleUpdate),
      realtimeEventBus.onCompanyEvent("trip_state_changed", handleUpdate),
      realtimeEventBus.onCompanyEvent("waypoint_state_changed", handleUpdate),
      realtimeEventBus.onCompanyEvent("load_current_waypoint_changed", handleUpdate),
      realtimeEventBus.onCompanyEvent("driver_state_changed", handleUpdate),
      realtimeEventBus.onCompanyEvent("driver_created", handleUpdate),
      // Driver status-change requests: refetch keeps `pending_status_change`
      // honest. Note the TTL sweep now also fires `resolved` (reason: expired)
      // from plain load reads, not only board reads — same handling either way,
      // and a snapshot refetch can never clobber a newer request the way a
      // hand-rolled clear without a request_uuid match could.
      realtimeEventBus.onCompanyEvent("load_status_change_requested", handleUpdate),
      realtimeEventBus.onCompanyEvent("load_status_change_resolved", handleUpdate),
    ];

    return () => {
      unbind.forEach((fn) => fn());
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [scopeKey, queryClient]);
};
