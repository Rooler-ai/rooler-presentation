import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import { trailersListTrailers } from "@/shared/api/generated/trailers/trailers";
import { trailersKeys } from "../api/query-keys";
import { mapApiTrailerToRow } from "../model/trailer";
import type { TrailersListTrailersParams } from "@/shared/api/generated/models";

export type TrailersQueryParams = TrailersListTrailersParams;

export function useTrailersQuery(params: TrailersQueryParams = {}) {
  const scopeKey = useScopeKey();

  const query = useQuery({
    queryKey: trailersKeys.list(scopeKey, params),
    queryFn: () => trailersListTrailers(params),
    enabled: Boolean(scopeKey),
  });

  const rows = useMemo(() => query.data?.items?.map(mapApiTrailerToRow) ?? [], [query.data]);

  return {
    ...query,
    rows,
    total: query.data?.meta?.total ?? 0,
    totalPages: query.data?.meta?.total_pages ?? 0,
    hasNext: query.data?.meta?.has_next ?? false,
  };
}

/** `enabled: false` holds the request — e.g. until query-config confirms a tab's clause. */
export function useInfiniteTrailersQuery(
  params: Omit<TrailersQueryParams, "page"> = {},
  { enabled = true }: { enabled?: boolean } = {},
) {
  const scopeKey = useScopeKey();

  return useInfiniteListQuery({
    queryKey: trailersKeys.list(scopeKey, { ...params, _infinite: true }),
    queryFn: (page) => trailersListTrailers({ ...params, page, limit: 50 }),
    mapPage: (p) => p.items?.map(mapApiTrailerToRow) ?? [],
    enabled: Boolean(scopeKey) && enabled,
  });
}
