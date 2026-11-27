"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { realtimeEventBus } from "@/shared/realtime/event-bus";

import { createCitationsRefetcher, isCitationEvent } from "./citations-realtime";

/**
 * `safety:company-{id}` with `area: "citations"` and a `citation.*` kind →
 * refetch the open ticket list and ticket page (Pattern A, invalidate-only;
 * the message carries no record data). Mounted by the Tickets route layout.
 */
export function useCitationsRealtime(enabled: boolean): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled) return;
    const refetcher = createCitationsRefetcher(queryClient);
    const unbind = realtimeEventBus.onSafety("safety.changed", (_qc, scopeKey, event) => {
      if (!isCitationEvent(event)) return;
      refetcher.schedule(scopeKey);
    });
    return () => {
      unbind();
      refetcher.cancel();
    };
  }, [enabled, queryClient]);
}
