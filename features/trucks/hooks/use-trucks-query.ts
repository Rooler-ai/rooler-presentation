import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import { trucksListTrucks } from "@/shared/api/generated/trucks/trucks";
import { trucksKeys } from "../api/query-keys";
import { mapApiTruckToRow } from "../model/truck";
import type { TrucksListTrucksParams } from "@/shared/api/generated/models";

export type TrucksQueryParams = TrucksListTrucksParams;

export function useTrucksQuery(params: TrucksQueryParams = {}) {
  const scopeKey = useScopeKey();

  const query = useQuery({
    queryKey: trucksKeys.list(scopeKey, params),
    queryFn: () => trucksListTrucks(params),
    enabled: Boolean(scopeKey),
  });

  const rows = useMemo(() => query.data?.items?.map(mapApiTruckToRow) ?? [], [query.data]);

  return {
    ...query,
    rows,
    total: query.data?.meta?.total ?? 0,
    totalPages: query.data?.meta?.total_pages ?? 0,
    hasNext: query.data?.meta?.has_next ?? false,
  };
}

/** `enabled: false` holds the request — e.g. until query-config confirms a tab's clause. */
export function useInfiniteTrucksQuery(
  params: Omit<TrucksQueryParams, "page"> = {},
  { enabled = true }: { enabled?: boolean } = {},
) {
  const scopeKey = useScopeKey();

  return useInfiniteListQuery({
    queryKey: trucksKeys.list(scopeKey, { ...params, _infinite: true }),
    queryFn: (page) => trucksListTrucks({ ...params, page, limit: 50 }),
    mapPage: (p) => p.items?.map(mapApiTruckToRow) ?? [],
    enabled: Boolean(scopeKey) && enabled,
  });
}
