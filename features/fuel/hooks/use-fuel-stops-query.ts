import { useInfiniteQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { fuelApi } from "../api/fuel";
import { fuelKeys } from "../api/query-keys";
import { mapFuelStopToRow } from "../model/fuel";
import { PAGE_SIZE } from "../lib/constants";
import type { FuelStopsListParams } from "../model/fuel";

export type FuelStopsQueryParams = Omit<FuelStopsListParams, "page" | "page_size">;

export function useInfiniteFuelStopsQuery(params: FuelStopsQueryParams = {}) {
  const scopeKey = useScopeKey();

  const query = useInfiniteQuery({
    queryKey: fuelKeys.list(scopeKey, { ...params, _infinite: true }),
    queryFn: ({ pageParam = 1 }) =>
      fuelApi.listFuelStops({
        ...params,
        page: pageParam as number,
        page_size: PAGE_SIZE,
      }),
    getNextPageParam: (lastPage) => {
      // Use local PAGE_SIZE constant (not the API-echoed value) so the
      // calculation is reliable even if the server normalises page_size.
      if (lastPage.items.length === 0) return undefined;
      const loaded = lastPage.page * PAGE_SIZE;
      return loaded < lastPage.total ? lastPage.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: Boolean(scopeKey),
  });

  const rows = useFlattenInfinitePages(query.data?.pages, (p) => p.items.map(mapFuelStopToRow));

  return {
    ...query,
    rows,
    total: query.data?.pages[0]?.total ?? 0,
  };
}
