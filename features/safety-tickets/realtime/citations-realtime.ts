import type { QueryClient } from "@tanstack/react-query";

import type { QueryScope } from "@/shared/api/create-query-keys";

import { citationKeys } from "../api/citation-keys";

/**
 * The `safety.changed` area tickets, notices and disqualifications arrive
 * under (handoff 14 "Realtime"). Not yet one of `SafetyChangedArea`'s
 * members, so it is compared as a plain string.
 */
export const CITATIONS_AREA = "citations";

/** A commit touching more than 50 records in one area sends this one message instead. */
const BULK_KIND = "safety.bulk_changed";

/**
 * Does this signal make the ticket caches stale? The ticket kinds
 * (`citation.created | updated | result_recorded`) and a bulk change of the
 * area; the notice / license-action / disqualification kinds belong to
 * their own screens.
 */
export function isCitationEvent(event: { area: string; kind: string }): boolean {
  if (event.area !== CITATIONS_AREA) return false;
  return event.kind === BULK_KIND || event.kind.startsWith("citation.");
}

/** A burst (one message per changed record) refetches once. */
export const CITATIONS_REFETCH_DEBOUNCE_MS = 300;

/**
 * Trailing-edge debounce over "refetch every ticket query of this scope"
 * (the list pages and any open ticket). Keyed by scope: a selection switch
 * mid-window drops the old scope's pending refetch.
 */
export function createCitationsRefetcher(
  queryClient: QueryClient,
  delayMs: number = CITATIONS_REFETCH_DEBOUNCE_MS,
) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pendingScope: QueryScope = null;

  const cancel = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    pendingScope = null;
  };

  const schedule = (scopeKey: QueryScope) => {
    if (pendingScope !== null && pendingScope !== scopeKey) cancel();
    if (timer !== null) clearTimeout(timer);
    pendingScope = scopeKey;
    timer = setTimeout(() => {
      cancel();
      void queryClient.invalidateQueries({ queryKey: citationKeys.all(scopeKey) });
    }, delayMs);
  };

  return { schedule, cancel };
}
