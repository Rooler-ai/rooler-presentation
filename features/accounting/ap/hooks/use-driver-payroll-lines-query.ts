import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { accountingSyncPollInterval } from "@/entities/accounting-sync";
import { apDriverPayrollLinesApi } from "../api/ap-driver-payroll-lines";
import { apDriverPayrollLinesKeys } from "../api/query-keys";
import {
  toDriverPayrollLinesListParams as toListParams,
  type DriverPayrollLinesQueryParams,
} from "../lib/list-params";
import { mapDriverPayrollLineToRow, type DriverPayrollLineRow } from "../model/driver-payroll-line";

export type { DriverPayrollLinesQueryParams } from "../lib/list-params";

/** Settlements for a run (or driver), flattened into rows for the table. */
export const useInfiniteDriverPayrollLinesQuery = (
  params: Omit<DriverPayrollLinesQueryParams, "page"> = {},
) => {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 100;

  const query = useInfiniteQuery({
    queryKey: apDriverPayrollLinesKeys.list(scopeKey, {
      ...params,
      limit,
    }),
    queryFn: ({ pageParam = 1 }) =>
      apDriverPayrollLinesApi.list({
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

  const rows: DriverPayrollLineRow[] = useFlattenInfinitePages(query.data?.pages, (page) =>
    (page.items ?? []).map(mapDriverPayrollLineToRow),
  );

  return { ...query, rows, total: query.data?.pages[0]?.meta.total ?? 0 };
};

export type UseDriverPayrollLineQueryOptions = { enabled?: boolean };

export const useDriverPayrollLineQuery = (
  dplUuid: string | null,
  opts?: UseDriverPayrollLineQueryOptions,
) => {
  const scopeKey = useScopeKey();
  const baseEnabled = Boolean(scopeKey) && Boolean(dplUuid);
  const enabled = opts?.enabled !== undefined ? baseEnabled && opts.enabled : baseEnabled;

  return useQuery({
    queryKey: apDriverPayrollLinesKeys.detail(scopeKey, dplUuid ?? ""),
    queryFn: () => apDriverPayrollLinesApi.get(dplUuid!),
    enabled,
    refetchInterval: (query) =>
      accountingSyncPollInterval(query.queryHash, query.state.data?.accounting_sync),
  });
};

export const useDriverPayrollLineTotalsQuery = (
  dplUuid: string | null,
  opts?: UseDriverPayrollLineQueryOptions,
) => {
  const scopeKey = useScopeKey();
  const baseEnabled = Boolean(scopeKey) && Boolean(dplUuid);
  const enabled = opts?.enabled !== undefined ? baseEnabled && opts.enabled : baseEnabled;

  return useQuery({
    queryKey: apDriverPayrollLinesKeys.totals(scopeKey, dplUuid ?? ""),
    queryFn: () => apDriverPayrollLinesApi.totals(dplUuid!),
    enabled,
  });
};
