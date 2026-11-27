"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { realtimeEventBus } from "@/shared/realtime/event-bus";
import { useScopeKey } from "@/shared/tenancy";

import { hrCandidatesKeys } from "../api/query-keys";
import { signalTouchesBoard } from "./board-signal";

/** One commit signals once per company of the organization — let the burst settle, then refetch once. */
const SETTLE_MS = 300;

/**
 * Live updates for the Candidates board (BAC-524 §7). After any candidate or
 * pipeline-stage write the backend sends `candidate_board.changed` on the
 * hiring channel of every company of the organization; the case's own events
 * cover `progress`, `blockers` and `cdl`. Signals settle for 300 ms, then the
 * board, the table's pages and the KPI tiles refetch — only the ones on
 * screen; the rest go stale.
 *
 * The hiring channel reaches `hiring_case:read` holders only, and
 * `over_time_limit` changes with the clock without a signal: the three reads
 * also refetch on window focus once a minute old.
 */
export function useCandidatesBoardRealtime() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!scopeKey) return;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const refetch = () => {
      timer = undefined;
      for (const queryKey of [
        hrCandidatesKeys.boards(scopeKey),
        hrCandidatesKeys.lists(scopeKey),
        hrCandidatesKeys.summaries(scopeKey),
      ]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    };

    const unbind = realtimeEventBus.onHiring("hiring.changed", (_qc, _companyId, signal) => {
      if (!signalTouchesBoard(signal)) return;
      clearTimeout(timer);
      timer = setTimeout(refetch, SETTLE_MS);
    });

    return () => {
      unbind();
      clearTimeout(timer);
    };
  }, [scopeKey, queryClient]);
}
