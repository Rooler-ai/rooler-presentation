"use client";

import { useInfiniteQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { tollTransactionsListCompanyTolls } from "@/shared/api/generated/toll-transactions/toll-transactions";
import type {
  TollTransactionsListCompanyTollsParams,
  TollTransactionRead,
} from "@/shared/api/generated/models";
import { mergeFiltersJson } from "@/shared/ui/query-filters";

import { tollKeys } from "../api/query-keys";

export type TollsQueryParams = Omit<TollTransactionsListCompanyTollsParams, "page" | "filters"> & {
  /**
   * The toolbar view's querykit fragment, already validated against the
   * endpoint's `query-config` by the caller (see `TOLL_VIEWS`).
   */
  viewFilter?: Record<string, unknown> | null;
  /** Pass-through from the QueryFilterPanel (panel wins on key conflict). */
  filters?: string | null;
  /** Hold the request until the caller knows what to ask for (e.g. a runtime query-config). */
  enabled?: boolean;
};

const buildInternalFilters = (params: TollsQueryParams): string | undefined =>
  params.viewFilter ? JSON.stringify(params.viewFilter) : undefined;

/** Infinite tolls list over the unified `{ items, meta }` envelope. */
export const useInfiniteTollsQuery = (params: TollsQueryParams = {}) => {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;
  const filters = mergeFiltersJson(buildInternalFilters(params), params.filters);
  const {
    viewFilter: _viewFilter,
    limit: _limit,
    filters: _external,
    enabled: _enabled,
    ...rest
  } = params;
  void _viewFilter;
  void _limit;
  void _external;
  void _enabled;

  const query = useInfiniteQuery({
    queryKey: tollKeys.list(scopeKey, { ...params, limit }),
    queryFn: ({ pageParam = 1 }) =>
      tollTransactionsListCompanyTolls({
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
    enabled: Boolean(scopeKey) && params.enabled !== false,
  });

  const rows: TollTransactionRead[] = useFlattenInfinitePages(
    query.data?.pages,
    (page) => page.items ?? [],
  );

  return { ...query, rows, total: query.data?.pages[0]?.meta.total ?? 0 };
};
