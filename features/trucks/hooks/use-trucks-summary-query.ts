import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { trucksTrucksSummary } from "@/shared/api/generated/trucks/trucks";
import { useScopeKey } from "@/shared/tenancy";

import { trucksKeys } from "../api/query-keys";

/**
 * The trucks board's status strip (`GET /trucks/summary`, BAC-519): the total
 * and a count per status over the same `filters` / `search` as the list. It
 * counts the whole filtered set, never the loaded page. Previous figures stay
 * while a new filter is in flight, as the trailers summary does, so the strip
 * doesn't blank out on every keystroke — but not while the request is held
 * (`enabled: false`), when the last filter's figures would describe rows the
 * grid isn't showing.
 */
export function useTrucksSummaryQuery({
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
    queryKey: trucksKeys.summary(
      scopeKey,
      JSON.stringify({ filters: filters ?? null, search: search ?? null }),
    ),
    queryFn: () => trucksTrucksSummary({ filters, search }),
    enabled: Boolean(scopeKey) && enabled,
    placeholderData: enabled ? keepPreviousData : undefined,
  });
}
