import { useInfiniteQuery, useQuery, type UseQueryOptions } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import type { PagePayrollRunListItem } from "@/shared/api/generated/models";

import { apPayrollRunsApi } from "../api/ap-payroll-runs";
import { apPayrollRunsKeys } from "../api/query-keys";
import {
  toPayrollRunsListParams as toListParams,
  type PayrollRunsQueryParams,
} from "../lib/list-params";
import { mapPayrollRunToRow, type PayrollRunRow } from "../model/payroll-run";

export type { PayrollRunsQueryParams } from "../lib/list-params";

export type UsePayrollRunsQueryOptions = Pick<
  UseQueryOptions<PagePayrollRunListItem>,
  "refetchInterval"
>;

/** Single-page list (e.g. for compact selectors). */
export const usePayrollRunsQuery = (
  params: PayrollRunsQueryParams = {},
  options?: UsePayrollRunsQueryOptions,
) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: apPayrollRunsKeys.list(scopeKey, params),
    queryFn: () => apPayrollRunsApi.list(toListParams(params)),
    enabled: Boolean(scopeKey),
    refetchInterval: options?.refetchInterval,
  });
};

/** Infinite list flattened into `PayrollRunRow[]` for the main table. */
export const useInfinitePayrollRunsQuery = (params: Omit<PayrollRunsQueryParams, "page"> = {}) => {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;

  const query = useInfiniteQuery({
    queryKey: apPayrollRunsKeys.list(scopeKey, { ...params, limit }),
    queryFn: ({ pageParam = 1 }) =>
      apPayrollRunsApi.list({
        ...toListParams(params),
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

  const rows: PayrollRunRow[] = useFlattenInfinitePages(query.data?.pages, (page) =>
    (page.items ?? []).map(mapPayrollRunToRow),
  );

  return {
    ...query,
    rows,
    total: query.data?.pages[0]?.meta.total ?? 0,
  };
};

export type UsePayrollRunQueryOptions = { enabled?: boolean };

/** Single run header (detail page). */
export const usePayrollRunQuery = (runUuid: string | null, opts?: UsePayrollRunQueryOptions) => {
  const scopeKey = useScopeKey();
  const baseEnabled = Boolean(scopeKey) && Boolean(runUuid);
  const enabled = opts?.enabled !== undefined ? baseEnabled && opts.enabled : baseEnabled;

  return useQuery({
    queryKey: apPayrollRunsKeys.detail(scopeKey, runUuid ?? ""),
    queryFn: () => apPayrollRunsApi.get(runUuid!),
    enabled,
  });
};

/** Aggregated breakdown + settlement status mix for a run. */
export const usePayrollRunTotalsQuery = (
  runUuid: string | null,
  opts?: UsePayrollRunQueryOptions,
) => {
  const scopeKey = useScopeKey();
  const baseEnabled = Boolean(scopeKey) && Boolean(runUuid);
  const enabled = opts?.enabled !== undefined ? baseEnabled && opts.enabled : baseEnabled;

  return useQuery({
    queryKey: apPayrollRunsKeys.totals(scopeKey, runUuid ?? ""),
    queryFn: () => apPayrollRunsApi.totals(runUuid!),
    enabled,
  });
};
