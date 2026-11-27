import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { trailersTrailersSummary } from "@/shared/api/generated/trailers/trailers";

import { trailersKeys } from "../api/query-keys";

export interface UseTrailersSummaryQueryParams {
  /** The `filters` JSON the list is using — pass it through unchanged. */
  filters?: string;
  search?: string;
}

/**
 * Counts over the trailers matching a set of filters (`GET /trailers/summary`).
 *
 * The endpoint aggregates the whole filtered set, not the loaded page, and only
 * agrees with the table when it receives the same `filters` / `search`;
 * pagination and sort are meaningless here and are not sent.
 *
 * The board calls this twice on purpose — once with the panel's filters alone,
 * whose `total` / `unassigned` / `inactive` / `by_motion_state.moving` are the
 * four tab counts, and once with the active tab's filter merged in, which is
 * what the footer's status chips describe. On the "All" tab both calls key the
 * same and React Query collapses them into one request.
 *
 * Previous data is kept while a new filter is in flight: the counts sit around
 * the table and would otherwise blank out on every keystroke, which reads as
 * "no trailers" rather than "still counting".
 */
export function useTrailersSummaryQuery(
  params: UseTrailersSummaryQueryParams = {},
  options: { enabled?: boolean } = {},
) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: trailersKeys.summary(scopeKey, JSON.stringify(params)),
    queryFn: () => trailersTrailersSummary(params),
    enabled: Boolean(scopeKey) && options.enabled !== false,
    placeholderData: keepPreviousData,
  });
}
