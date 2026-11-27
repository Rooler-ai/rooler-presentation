"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { realtimeEventBus } from "@/shared/realtime/event-bus";

import { isOutsideSafetyBoards, safetyKeysForAreas } from "./safety-realtime-keys";
import { type QueryScope } from "@/shared/api/create-query-keys";

/** Coalesce a burst (one message per changed record) into one refetch. */
const DEBOUNCE_MS = 300;

/**
 * Invalidate-only handler for `safety:company-{id}` (pattern A). Messages
 * carry no record data, so every area seen in the window is collected and its
 * roots refetched once the burst settles (`safetyKeysForAreas`). Mounted once
 * by the Safety layout; the server subscribes the user, never the client.
 */
export function useSafetyRealtime(scopeKey: QueryScope) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!scopeKey) return;

    const pending = new Set<string>();
    let timer: ReturnType<typeof setTimeout> | null = null;

    const flush = () => {
      timer = null;
      const keys = safetyKeysForAreas(scopeKey, pending);
      pending.clear();
      keys.forEach((queryKey) => void queryClient.invalidateQueries({ queryKey }));
    };

    const unbind = realtimeEventBus.onSafety("safety.changed", (_qc, _cid, event) => {
      // Fleet insurance and the drivers ride the same channel but have no
      // Safety board — their own handlers refetch them.
      if (isOutsideSafetyBoards(event.area)) return;
      pending.add(event.area);
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(flush, DEBOUNCE_MS);
    });

    return () => {
      unbind();
      if (timer !== null) clearTimeout(timer);
    };
  }, [scopeKey, queryClient]);
}
