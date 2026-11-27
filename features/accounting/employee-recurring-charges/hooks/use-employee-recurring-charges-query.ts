"use client";

import { useInfiniteQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import type { AccountingEmployeeRecurringChargesListEmployeeRecurringChargesParams } from "@/shared/api/generated/models";

import { employeeRecurringChargesApi } from "../api/employee-recurring-charges";
import { employeeRecurringChargesKeys } from "../api/query-keys";
import {
  mapEmployeeRecurringChargeToRow,
  type EmployeeRecurringChargeRow,
} from "../model/employee-recurring-charge";

/** List params minus the cursor field the hook manages itself. */
export type EmployeeRecurringChargesQueryParams = Omit<
  AccountingEmployeeRecurringChargesListEmployeeRecurringChargesParams,
  "page"
>;

/** Infinite list flattened into rows for the table. */
export const useInfiniteEmployeeRecurringChargesQuery = (
  params: EmployeeRecurringChargesQueryParams = {},
  { enabled = true }: { enabled?: boolean } = {},
) => {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;

  const query = useInfiniteQuery({
    queryKey: employeeRecurringChargesKeys.list(scopeKey, { ...params, limit }),
    queryFn: ({ pageParam = 1 }) =>
      employeeRecurringChargesApi.list({
        ...params,
        page: pageParam as number,
        limit,
      }),
    getNextPageParam: (lastPage) => {
      const loaded = lastPage.meta.page * lastPage.meta.limit;
      return loaded < lastPage.meta.total ? lastPage.meta.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: Boolean(scopeKey) && enabled,
  });

  const rows: EmployeeRecurringChargeRow[] = useFlattenInfinitePages(query.data?.pages, (page) =>
    (page.items ?? []).map(mapEmployeeRecurringChargeToRow),
  );

  return { ...query, rows, total: query.data?.pages[0]?.meta.total ?? 0 };
};
