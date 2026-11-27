"use client";

import { useInfiniteQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { reportsGetPayrollAdjustmentsReportEndpoint } from "@/shared/api/generated/reports/reports";
import type {
  AdjustmentReportRow,
  ReportsGetPayrollAdjustmentsReportEndpointParams,
} from "@/shared/api/generated/models";

import { payrollAdjustmentsReportKeys } from "../api/query-keys";

export type PayrollAdjustmentsReportQueryParams = Omit<
  ReportsGetPayrollAdjustmentsReportEndpointParams,
  "page"
> & {
  enabled?: boolean;
};

/** Infinite Payroll Adjustments report list — one call per `type` (pay/charge; two distinct tables). */
export const useInfinitePayrollAdjustmentsReportQuery = (
  params: PayrollAdjustmentsReportQueryParams = {},
) => {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;
  const { enabled, ...rest } = params;

  const query = useInfiniteQuery({
    queryKey: payrollAdjustmentsReportKeys.list(scopeKey, { ...rest, limit }),
    queryFn: ({ pageParam = 1 }) =>
      reportsGetPayrollAdjustmentsReportEndpoint({ ...rest, page: pageParam as number, limit }),
    getNextPageParam: (lastPage) => {
      const loaded = lastPage.meta.page * lastPage.meta.limit;
      return loaded < lastPage.meta.total ? lastPage.meta.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: Boolean(scopeKey) && enabled !== false,
  });

  const rows: AdjustmentReportRow[] = useFlattenInfinitePages(
    query.data?.pages,
    (page) => page.items ?? [],
  );

  return { ...query, rows, total: query.data?.pages[0]?.meta.total ?? 0 };
};
