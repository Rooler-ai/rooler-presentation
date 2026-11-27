"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { realtimeEventBus } from "@/shared/realtime/event-bus";

import { createInsuranceRefetcher, isInsuranceEvent } from "./insurance-realtime-keys";

/**
 * `safety:company-{id}` with `area: "insurance"` → refetch the fleet-insurance
 * caches (Pattern A, invalidate-only; backend answer 5). Policies, notices, reports,
 * documents (a read finishing included) and the liability watch refetch by
 * `entity`, a bulk change refetches the whole slice, and every change also
 * refetches the truck / trailer insurance cards and the compliance items —
 * debounced ~300 ms (`insuranceKeysForEvent`). Mounted once in `RealtimeProvider`.
 *
 * `enabled` = connected session AND `fleet_insurance:read`. The channel is off
 * until the backend sets `REALTIME_SAFETY_CHANNEL`, so the documents' read
 * polling stays as the fallback.
 */
export function useFleetInsuranceRealtime(enabled: boolean): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled) return;

    const refetcher = createInsuranceRefetcher(queryClient);
    const unbind = realtimeEventBus.onSafety("safety.changed", (_qc, scopeKey, event) => {
      if (!isInsuranceEvent(event)) return;
      refetcher.schedule(scopeKey, event);
    });

    return () => {
      unbind();
      refetcher.cancel();
    };
  }, [enabled, queryClient]);
}
