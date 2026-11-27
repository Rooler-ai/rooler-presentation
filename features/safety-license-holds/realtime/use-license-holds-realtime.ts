"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import type { QueryScope } from "@/shared/api/create-query-keys";
import { realtimeEventBus } from "@/shared/realtime/event-bus";

import { licenseHoldKeys } from "../api/query-keys";
import { isLicenseHoldSignal } from "./license-holds-signal";

/** Coalesce a burst (a conviction starting a notice and a likely disqualification) into one refetch. */
const DEBOUNCE_MS = 300;

/**
 * Notice / license-action / disqualification signals on `safety:company-{id}`
 * → refetch both tabs and the open record (pattern A, invalidate-only). Keyed
 * by kind rather than area, so it keeps working whether or not `citations` is
 * a registered Safety area. Mounted by the License holds page.
 */
export function useLicenseHoldsRealtime(scopeKey: QueryScope): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!scopeKey) return;
    let timer: ReturnType<typeof setTimeout> | null = null;

    // The bus hands the scope key it is bound to (the page's own); keys are built from it.
    const unbind = realtimeEventBus.onSafety("safety.changed", (_qc, eventScope, event) => {
      if (!isLicenseHoldSignal(event)) return;
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        void queryClient.invalidateQueries({ queryKey: licenseHoldKeys.root(eventScope) });
      }, DEBOUNCE_MS);
    });

    return () => {
      unbind();
      if (timer !== null) clearTimeout(timer);
    };
  }, [scopeKey, queryClient]);
}
