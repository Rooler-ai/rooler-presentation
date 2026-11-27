import { useMemo } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { generalIssuesListCompanyGeneralIssues } from "@/shared/api/generated/general-issues/general-issues";
import type { GeneralIssuesListCompanyGeneralIssuesParams } from "@/shared/api/generated/models";

import { generalIssuesKeys } from "../api/query-keys";
import { mapGeneralIssueToRow } from "../model";

export type GeneralIssuesInfiniteQueryParams = Omit<
  GeneralIssuesListCompanyGeneralIssuesParams,
  "page"
>;

/** Infinite (scroll) list backing the general issues table. */
export const useInfiniteGeneralIssuesQuery = (params: GeneralIssuesInfiniteQueryParams = {}) => {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;

  const baseParams = useMemo((): Omit<GeneralIssuesListCompanyGeneralIssuesParams, "page"> => {
    const next: Omit<GeneralIssuesListCompanyGeneralIssuesParams, "page"> = {
      limit,
      sort: params.sort ?? "created_at:desc",
    };
    if (params.search?.trim()) {
      next.search = params.search.trim();
    }
    if (params.filters?.trim()) {
      next.filters = params.filters.trim();
    }
    return next;
  }, [limit, params.search, params.filters, params.sort]);

  const query = useInfiniteQuery({
    queryKey: generalIssuesKeys.list(scopeKey, {
      ...baseParams,
      _infinite: true,
    } as Record<string, unknown>),
    queryFn: ({ pageParam }) =>
      generalIssuesListCompanyGeneralIssues({ ...baseParams, page: pageParam as number }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.meta.has_next ? lastPage.meta.page + 1 : undefined),
    enabled: Boolean(scopeKey),
  });

  const rows = useFlattenInfinitePages(query.data?.pages, (page) =>
    (page.items ?? []).map(mapGeneralIssueToRow),
  );

  return { ...query, rows };
};
