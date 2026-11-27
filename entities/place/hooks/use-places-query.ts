import { useMemo } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { placeApi } from "@/entities/place";
import type { PlacesListParams } from "@/entities/place";
import { placeKeys } from "@/entities/place";
import { mapApiPlaceToRow } from "@/entities/place";

export type PlacesQueryParams = PlacesListParams;

export function useInfinitePlacesQuery(params: PlacesQueryParams = {}) {
  const scopeKey = useScopeKey();

  const query = useInfiniteQuery({
    queryKey: placeKeys.list(scopeKey, params),
    queryFn: ({ pageParam = 1 }) =>
      placeApi.listPlaces({ ...params, page: pageParam as number, limit: 50 }),
    getNextPageParam: (lastPage) =>
      lastPage.meta && lastPage.meta.page < lastPage.meta.total_pages
        ? lastPage.meta.page + 1
        : undefined,
    initialPageParam: 1,
    enabled: Boolean(scopeKey),
  });

  const rows = useFlattenInfinitePages(query.data?.pages, (p) =>
    (p.items ?? []).map(mapApiPlaceToRow),
  );

  return {
    ...query,
    rows,
    total: query.data?.pages[0]?.meta?.total ?? 0,
    hasNext: query.hasNextPage,
  };
}

export function usePlacesQuery(params: PlacesQueryParams = {}) {
  const scopeKey = useScopeKey();

  const query = useQuery({
    queryKey: placeKeys.list(scopeKey, params),
    queryFn: () => placeApi.listPlaces(params),
    enabled: Boolean(scopeKey),
  });

  const rows = useMemo(() => query.data?.items?.map(mapApiPlaceToRow) ?? [], [query.data]);

  return { ...query, rows, total: query.data?.meta?.total ?? 0 };
}
