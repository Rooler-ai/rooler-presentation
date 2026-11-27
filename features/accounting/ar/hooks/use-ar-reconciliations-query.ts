"use client";

import { useInfiniteQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { accountingArReconciliationListReconciliationRuns } from "@/shared/api/generated/accounting-—-ar-reconciliation/accounting-—-ar-reconciliation";
import type {
  AccountingArReconciliationListReconciliationRunsParams,
  ArReconciliationRead,
} from "@/shared/api/generated/models";

import { arReconciliationsKeys } from "../api/query-keys";

export type ArReconciliationsQueryParams = AccountingArReconciliationListReconciliationRunsParams;

/**
 * Reconciliation runs — `GET /accounting/ar/reconciliations`, drafts and posted alike.
 * Filter/sort capabilities come from the `/reconciliations/query-config` sibling.
 */
export const useInfiniteArReconciliationsQuery = (
  params: Omit<ArReconciliationsQueryParams, "page"> = {},
) => {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;

  const query = useInfiniteQuery({
    queryKey: arReconciliationsKeys.list(scopeKey, { ...params, limit }),
    queryFn: ({ pageParam = 1 }) =>
      accountingArReconciliationListReconciliationRuns({
        ...params,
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

  const rows: ArReconciliationRead[] = useFlattenInfinitePages(
    query.data?.pages,
    (page) => page.items ?? [],
  );

  return {
    ...query,
    rows,
    total: query.data?.pages[0]?.meta.total ?? 0,
  };
};
