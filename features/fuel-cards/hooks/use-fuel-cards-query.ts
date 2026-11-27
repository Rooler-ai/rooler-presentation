"use client";

import { useInfiniteQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { fuelCardsList } from "@/shared/api/generated/fuel-cards/fuel-cards";
import type {
  FuelCardRead,
  FuelCardStatus,
  FuelCardsListParams,
} from "@/shared/api/generated/models";
import { mergeFiltersJson } from "@/shared/ui/query-filters";

import { fuelCardKeys } from "../api/query-keys";

export type FuelCardsQueryParams = Omit<FuelCardsListParams, "page" | "filters"> & {
  /** Status tab — omitted from the request when "all". */
  status?: FuelCardStatus | "all";
  /** Pass-through from the QueryFilterPanel (panel wins on key conflict). */
  filters?: string | null;
};

const buildInternalFilters = (params: FuelCardsQueryParams): string | undefined => {
  const obj: Record<string, { $eq: string }> = {};
  if (params.status && params.status !== "all") obj.status = { $eq: params.status };
  return Object.keys(obj).length ? JSON.stringify(obj) : undefined;
};

/** Infinite fuel-cards list over the unified `{ items, meta }` envelope. */
export const useInfiniteFuelCardsQuery = (params: FuelCardsQueryParams = {}) => {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;
  const filters = mergeFiltersJson(buildInternalFilters(params), params.filters);
  const { status: _status, limit: _limit, filters: _external, ...rest } = params;
  void _status;
  void _limit;
  void _external;

  const query = useInfiniteQuery({
    queryKey: fuelCardKeys.list(scopeKey, { ...params, limit }),
    queryFn: ({ pageParam = 1 }) =>
      fuelCardsList({
        ...rest,
        filters,
        page: pageParam as number,
        limit,
      }),
    getNextPageParam: (lastPage) => {
      const loaded = lastPage.meta.page * lastPage.meta.limit;
      return loaded < lastPage.meta.total ? lastPage.meta.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: Boolean(scopeKey),
  });

  const rows: FuelCardRead[] = useFlattenInfinitePages(
    query.data?.pages,
    (page) => page.items ?? [],
  );

  return { ...query, rows, total: query.data?.pages[0]?.meta.total ?? 0 };
};
