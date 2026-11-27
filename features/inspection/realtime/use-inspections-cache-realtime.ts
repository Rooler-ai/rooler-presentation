"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { realtimeEventBus } from "@/shared/realtime/event-bus";
import { createSafetyRefetcher, touchesInspectionCache } from "./safety-refetcher";

/**
 * `safety:company-{id}` → refetch the fleet / driver inspection caches
 * (Pattern A, invalidate-only).
 *
 * The Safety section has its own `useSafetyRealtime` (`@/entities/safety`,
 * mounted in the Safety layout) for the `safetyKeys` boards. This one is the
 * global counterpart for `inspectionsKeys` — the driver Inspections tab, the
 * truck close-out / overview and the "needs a person" queue live outside the
 * Safety layout too. A `safety.changed` names the area but (for bulk changes)
 * no record, so any area that can touch inspection data refetches the whole
 * inspection cache, debounced ~300 ms. Mounted once in `RealtimeProvider`.
 *
 * `enabled` = connected session AND `inspection:read` (without it the channel
 * never carries inspection areas; the gate keeps the handler off the bus too).
 */
export function useInspectionsCacheRealtime(enabled: boolean): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled) return;

    const refetcher = createSafetyRefetcher(queryClient);
    const unbind = realtimeEventBus.onSafety("safety.changed", (_qc, scopeKey, event) => {
      if (!touchesInspectionCache(event.area)) return;
      refetcher.schedule(scopeKey);
    });

    return () => {
      unbind();
      refetcher.cancel();
    };
  }, [enabled, queryClient]);
}
