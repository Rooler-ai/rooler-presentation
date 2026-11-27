"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import {
  accountingArReconciliationGetReconciliationRun,
  accountingArReconciliationListReconciliationRunLines,
  accountingArReconciliationListRunRemittanceRows,
} from "@/shared/api/generated/accounting-—-ar-reconciliation/accounting-—-ar-reconciliation";
import type {
  AccountingArReconciliationListReconciliationRunLinesParams,
  AccountingArReconciliationListRunRemittanceRowsParams,
  ArReconciliationLineRead,
  ArRemittanceRowRead,
} from "@/shared/api/generated/models";

import { arReconciliationsKeys } from "../api/query-keys";

type PageMeta = { page: number; limit: number; total: number };

const nextPage = (lastPage: { meta: PageMeta }) => {
  const loaded = lastPage.meta.page * lastPage.meta.limit;
  return loaded < lastPage.meta.total ? lastPage.meta.page + 1 : undefined;
};

/** One reconciliation run — `GET /accounting/ar/reconciliations/{uuid}`. */
export const useArReconciliationQuery = (runUuid: string | null) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: arReconciliationsKeys.detail(scopeKey, runUuid ?? ""),
    queryFn: () => accountingArReconciliationGetReconciliationRun(runUuid!),
    enabled: Boolean(scopeKey) && Boolean(runUuid),
  });
};

export type ArReconciliationLinesQueryParams = Omit<
  AccountingArReconciliationListReconciliationRunLinesParams,
  "page"
>;

/** The run's invoices — the expected side. */
export const useInfiniteArReconciliationLinesQuery = (
  runUuid: string,
  params: ArReconciliationLinesQueryParams = {},
) => {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;

  const query = useInfiniteQuery({
    queryKey: arReconciliationsKeys.lines(scopeKey, runUuid, { ...params, limit }),
    queryFn: ({ pageParam = 1 }) =>
      accountingArReconciliationListReconciliationRunLines(runUuid, {
        ...params,
        page: pageParam as number,
        limit,
      }),
    getNextPageParam: nextPage,
    initialPageParam: 1,
    enabled: Boolean(scopeKey) && Boolean(runUuid),
  });

  const rows: ArReconciliationLineRead[] = useFlattenInfinitePages(
    query.data?.pages,
    (page) => page.items ?? [],
  );

  return { ...query, rows, total: query.data?.pages[0]?.meta.total ?? 0 };
};

export type ArRemittanceRowsQueryParams = Omit<
  AccountingArReconciliationListRunRemittanceRowsParams,
  "page"
> & { enabled?: boolean };

/** Every line of the payer's report — the received side. */
export const useInfiniteArRemittanceRowsQuery = (
  runUuid: string,
  params: ArRemittanceRowsQueryParams = {},
) => {
  const scopeKey = useScopeKey();
  const { enabled = true, ...queryParams } = params;
  const limit = queryParams.limit ?? 50;

  const query = useInfiniteQuery({
    queryKey: arReconciliationsKeys.remittanceRows(scopeKey, runUuid, { ...queryParams, limit }),
    queryFn: ({ pageParam = 1 }) =>
      accountingArReconciliationListRunRemittanceRows(runUuid, {
        ...queryParams,
        page: pageParam as number,
        limit,
      }),
    getNextPageParam: nextPage,
    initialPageParam: 1,
    enabled: Boolean(scopeKey) && Boolean(runUuid) && enabled,
  });

  const rows: ArRemittanceRowRead[] = useFlattenInfinitePages(
    query.data?.pages,
    (page) => page.items ?? [],
  );

  return { ...query, rows, total: query.data?.pages[0]?.meta.total ?? 0 };
};
