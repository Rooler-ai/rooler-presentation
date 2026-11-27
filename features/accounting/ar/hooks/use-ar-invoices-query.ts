"use client";

import { useInfiniteQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { accountingArInvoicesListInvoices } from "@/shared/api/generated/accounting-—-ar-invoices/accounting-—-ar-invoices";
import type { AccountingArInvoicesListInvoicesParams } from "@/shared/api/generated/models";

import { arInvoicesKeys } from "../api/query-keys";

export type ArInvoicesQueryParams = AccountingArInvoicesListInvoicesParams & {
  /** Hold the request until the caller knows what to ask for (e.g. a runtime
   * query-config confirming a scope filter is supported). Defaults to on. */
  enabled?: boolean;
};

/**
 * Every invoice line in the company, across every batch — `GET /accounting/ar/invoices`.
 * Rows are the same `ArBatchLoadRead` the batch-scoped loads list returns, so the Invoices
 * tab reuses `getArBatchLoadsColumns`. Filter/sort capabilities come from the
 * `/invoices/query-config` sibling.
 */
export const useInfiniteArInvoicesQuery = (params: Omit<ArInvoicesQueryParams, "page"> = {}) => {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;
  const { enabled, ...queryParams } = params;

  const query = useInfiniteQuery({
    queryKey: arInvoicesKeys.list(scopeKey, { ...queryParams, limit }),
    queryFn: ({ pageParam = 1 }) =>
      accountingArInvoicesListInvoices({ ...queryParams, page: pageParam as number, limit }),
    getNextPageParam: (lastPage) => {
      const loaded = lastPage.meta.page * lastPage.meta.limit;
      return loaded < lastPage.meta.total ? lastPage.meta.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: Boolean(scopeKey) && enabled !== false,
  });

  const rows = useFlattenInfinitePages(query.data?.pages, (page) => page.items ?? []);

  return {
    ...query,
    rows,
    total: query.data?.pages[0]?.meta.total ?? 0,
  };
};
