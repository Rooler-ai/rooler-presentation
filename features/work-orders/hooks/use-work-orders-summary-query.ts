import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { workOrdersWorkOrdersSummary } from "@/shared/api/generated/work-orders/work-orders";
import { useScopeKey } from "@/shared/tenancy";

import { workOrdersKeys } from "../api/query-keys";

/**
 * The work orders board's status strip (`GET /fleet/work-orders/summary`,
 * BAC-519): the total and a count per status over the same `filters` /
 * `search` as the list. It counts the whole filtered set, never the loaded
 * page. Previous figures stay while a new filter is in flight, as the trailers
 * summary does, so the strip doesn't blank out on every keystroke — but not
 * while the request is held (`enabled: false`, a tab whose clause query-config
 * doesn't declare): the grid then shows no rows, and the last tab's figures
 * would describe rows that aren't there.
 */
export function useWorkOrdersSummaryQuery({
  filters,
  search,
  enabled = true,
}: {
  filters?: string;
  search?: string;
  enabled?: boolean;
}) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: workOrdersKeys.summary(
      scopeKey,
      JSON.stringify({ filters: filters ?? null, search: search ?? null }),
    ),
    queryFn: () => workOrdersWorkOrdersSummary({ filters, search }),
    enabled: Boolean(scopeKey) && enabled,
    placeholderData: enabled ? keepPreviousData : undefined,
  });
}
