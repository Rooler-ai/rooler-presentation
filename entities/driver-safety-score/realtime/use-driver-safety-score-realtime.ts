"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { realtimeEventBus } from "@/shared/realtime/event-bus";

import { driverSafetyScoreKeys } from "../api/query-keys";
import { driverSafetyScoreRefetch } from "./driver-safety-score-signal";

/**
 * Refetch a driver's cached safety score when the backend says it moved
 * (`safety.changed`, `area: "drivers"`, `kind: "driver_safety_score.changed"`
 * — `driverSafetyScoreRefetch`); pattern A, invalidate-only. A bulk change
 * refetches every cached score; only the ones on screen refetch. Mounted once
 * in `RealtimeProvider`; `enabled` = connected session AND both read permissions.
 */
export function useDriverSafetyScoreRealtime(enabled: boolean): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled) return;

    return realtimeEventBus.onSafety("safety.changed", (_qc, scopeKey, event) => {
      const refetch = driverSafetyScoreRefetch(event);
      if (!refetch) return;
      void queryClient.invalidateQueries({
        queryKey: refetch.driverUuid
          ? driverSafetyScoreKeys.detail(scopeKey, refetch.driverUuid)
          : driverSafetyScoreKeys.all(scopeKey),
      });
    });
  }, [enabled, queryClient]);
}
