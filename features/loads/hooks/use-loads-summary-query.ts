import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { loadsGetLoadsSummaryEndpoint } from "@/shared/api/generated/loads/loads";

import { loadsKeys } from "../api/query-keys";

export interface UseLoadsSummaryQueryParams {
  /** The `filters` JSON the list is using — pass it through unchanged. */
  filters?: string;
  search?: string;
}

/**
 * Totals over the loads matching the current filters (`GET /loads/summary`).
 *
 * The endpoint aggregates the whole filtered set, not the page, and only agrees
 * with the table when it receives the same `filters` / `search`. Pagination and
 * sort are meaningless here and are not sent.
 *
 * Previous data is kept while a new filter is in flight: the bar sits above the
 * table and would otherwise blank out on every keystroke, which reads as "no
 * data" rather than "still counting".
 */
export function useLoadsSummaryQuery(
  params: UseLoadsSummaryQueryParams = {},
  options: { enabled?: boolean } = {},
) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: loadsKeys.summary(scopeKey, JSON.stringify(params)),
    queryFn: () => loadsGetLoadsSummaryEndpoint(params),
    enabled: Boolean(scopeKey) && options.enabled !== false,
    placeholderData: keepPreviousData,
  });
}
