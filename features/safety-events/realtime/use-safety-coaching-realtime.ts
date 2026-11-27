"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { realtimeEventBus } from "@/shared/realtime/event-bus";

import { safetyEventKeys } from "../api/query-keys";
import { isSafetyCoachingSignal } from "./coaching-realtime-kinds";
import type { ScopeKey } from "@/shared/tenancy";

/** Coalesce a burst (a step, its letter, the training) into one refetch. */
const DEBOUNCE_MS = 300;

/**
 * Driver coaching signals (`safety.changed`, `area: "drivers"`, kinds in
 * `SAFETY_COACHING_KINDS`) → refetch everything under `safetyKeys.events(cid)`
 * once the burst settles; pattern A, invalidate-only. The Safety layout's
 * `useSafetyRealtime` ignores area `drivers`, and the driver page lives outside
 * it, so this is mounted once in `RealtimeProvider` (`enabled` = connected
 * session AND `safety_event:read`).
 */
export function useSafetyCoachingRealtime(enabled: boolean): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled) return;

    const pending = new Set<ScopeKey>();
    let timer: ReturnType<typeof setTimeout> | null = null;

    const flush = () => {
      timer = null;
      pending.forEach(
        (scopeKey) =>
          void queryClient.invalidateQueries({ queryKey: safetyEventKeys.root(scopeKey) }),
      );
      pending.clear();
    };

    const unbind = realtimeEventBus.onSafety("safety.changed", (_qc, scopeKey, event) => {
      if (!isSafetyCoachingSignal(event)) return;
      pending.add(scopeKey);
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(flush, DEBOUNCE_MS);
    });

    return () => {
      unbind();
      if (timer !== null) clearTimeout(timer);
    };
  }, [enabled, queryClient]);
}
