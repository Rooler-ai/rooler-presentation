import { useMemo } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { inspectionsListInspections } from "@/shared/api/generated/inspections/inspections";
import type { InspectionsListInspectionsParams } from "@/shared/api/generated/models";

import { inspectionsKeys } from "../api/query-keys";
import { mapInspectionToRow } from "../model";

export type InspectionsInfiniteQueryParams = Omit<InspectionsListInspectionsParams, "page"> & {
  /** Hold the request — for hosts that read the list through another path. */
  enabled?: boolean;
};

/** Infinite (scroll) list backing the inspections table. */
export const useInfiniteInspectionsQuery = (params: InspectionsInfiniteQueryParams = {}) => {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;

  const baseParams = useMemo((): Omit<InspectionsListInspectionsParams, "page"> => {
    const next: Omit<InspectionsListInspectionsParams, "page"> = {
      limit,
      sort: params.sort ?? "created_at:desc",
    };
    if (params.search?.trim()) {
      next.search = params.search.trim();
    }
    // The toolbar's filter panel serialises its rules into the unified
    // envelope's `filters` JSON — part of the query key, so narrowing refetches.
    if (params.filters) {
      next.filters = params.filters;
    }
    return next;
  }, [limit, params.search, params.sort, params.filters]);

  const query = useInfiniteQuery({
    queryKey: inspectionsKeys.list(scopeKey, {
      ...baseParams,
      _infinite: true,
    } as Record<string, unknown>),
    queryFn: ({ pageParam }) =>
      inspectionsListInspections({ ...baseParams, page: pageParam as number }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.meta.has_next ? lastPage.meta.page + 1 : undefined),
    enabled: Boolean(scopeKey) && (params.enabled ?? true),
  });

  const rows = useFlattenInfinitePages(query.data?.pages, (page) =>
    (page.items ?? []).map(mapInspectionToRow),
  );

  return { ...query, rows };
};
