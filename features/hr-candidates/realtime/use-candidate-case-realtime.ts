"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { realtimeEventBus } from "@/shared/realtime/event-bus";

import { hrCandidatesKeys } from "../api/query-keys";
import { BULK_HIRING_KIND, isCaseQueryKey, signalTouchesCase } from "./case-signal";
import { useScopeKey } from "@/shared/tenancy";

/** One commit publishes a signal per record it touched — let the burst settle, then refetch once. */
const SETTLE_MS = 300;

/**
 * Live updates for the open candidate page (row 14c, guide 02 "Realtime"):
 * every hiring write publishes `hiring.changed` on `hiring:company-{id}`
 * after commit — a driver signing consents, a check's result, a teammate's
 * step command, a task on the case. A signal for this case (or its person)
 * refetches the page's queries that name the case, the person or the touched
 * record; `hiring.bulk_changed` refetches everything hiring. Only the queries
 * on screen refetch, the rest go stale. Signals settle for 300 ms first.
 */
export function useCandidateCaseRealtime(caseUuid: string, personUuid?: string | null) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!scopeKey || !caseUuid) return;
    const scope = hrCandidatesKeys.all(scopeKey);
    let pending: Set<string> | "all" | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const refetch = () => {
      const touched = pending;
      pending = null;
      timer = undefined;
      if (touched === "all") void queryClient.invalidateQueries({ queryKey: scope });
      else if (touched)
        void queryClient.invalidateQueries({
          predicate: (query) => isCaseQueryKey(query.queryKey, scope, touched),
        });
    };

    const unbind = realtimeEventBus.onHiring("hiring.changed", (_qc, _companyId, signal) => {
      if (!signalTouchesCase(signal, { caseUuid, personUuid })) return;
      if (signal.kind === BULK_HIRING_KIND) pending = "all";
      else if (pending !== "all") {
        pending ??= new Set([caseUuid]);
        if (personUuid) pending.add(personUuid);
        if (signal.uuid) pending.add(signal.uuid);
      }
      clearTimeout(timer);
      timer = setTimeout(refetch, SETTLE_MS);
    });

    return () => {
      unbind();
      clearTimeout(timer);
    };
  }, [scopeKey, caseUuid, personUuid, queryClient]);
}
