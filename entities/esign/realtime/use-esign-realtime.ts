"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { realtimeEventBus } from "@/shared/realtime/event-bus";

import { esignKeys } from "../api/query-keys";
import { isEsignSignal } from "./esign-signal";
import { useScopeKey } from "@/shared/tenancy";

/** One commit publishes a signal per record it touched — let the burst settle, then refetch once. */
const SETTLE_MS = 300;

/**
 * Live updates for the E-sign section: hiring publishes `hiring.changed` with
 * `entity: "esign_package"` on `hiring:company-{id}` for every package change
 * (sent, opened, signed, the turn moving to you …), and `hiring.bulk_changed`
 * for a large commit. Either refetches every e-sign query (`esignKeys.all`) —
 * only those on screen refetch, the rest go stale. Signals settle for 300 ms.
 *
 * Limits: the channel is granted with `hiring_case:read`, and the e-sign
 * module publishes nothing itself, so a driver-owned package (sent after
 * hire) changes without a signal — refetch after your own writes.
 */
export function useEsignRealtime() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!scopeKey) return;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const refetch = () => {
      timer = undefined;
      void queryClient.invalidateQueries({ queryKey: esignKeys.all(scopeKey) });
    };

    const unbind = realtimeEventBus.onHiring("hiring.changed", (_qc, _companyId, signal) => {
      if (!isEsignSignal(signal)) return;
      clearTimeout(timer);
      timer = setTimeout(refetch, SETTLE_MS);
    });

    return () => {
      unbind();
      clearTimeout(timer);
    };
  }, [scopeKey, queryClient]);
}
