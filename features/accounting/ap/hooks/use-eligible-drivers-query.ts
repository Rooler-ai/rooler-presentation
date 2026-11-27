import { useInfiniteQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { accountingApV2PayrollRunsListDrivers } from "@/shared/api/generated/accounting-—-ap-v2-payroll-runs/accounting-—-ap-v2-payroll-runs";
import type {
  AccountingApV2PayrollRunsListDriversParams,
  DriverPayrollPreview,
} from "@/shared/api/generated/models";

import { apPayrollRunsKeys } from "../api/query-keys";

export type EligibleDriversQueryParams = Omit<AccountingApV2PayrollRunsListDriversParams, "page">;

/**
 * Candidate drivers for a payroll run, paged like every other infinite table —
 * the "By driver" grid of the create-run screen and the run page's "Add
 * drivers" picker (`AddDriversPanel`).
 *
 * `filters` / `search` come straight from the screen's query-config controls;
 * `with_trips_only` and `available_only` are the endpoint's plain params (the
 * latter only means something alongside a `period` clause).
 */
export const useEligibleDriversQuery = (
  params: EligibleDriversQueryParams,
  opts?: { enabled?: boolean },
) => {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 200;

  const query = useInfiniteQuery({
    queryKey: apPayrollRunsKeys.driverOptions(scopeKey, { ...params, limit, _list: "infinite" }),
    queryFn: ({ pageParam = 1 }) =>
      accountingApV2PayrollRunsListDrivers({ ...params, page: pageParam as number, limit }),
    getNextPageParam: (lastPage) => {
      const loaded = lastPage.meta.page * lastPage.meta.limit;
      return loaded < lastPage.meta.total ? lastPage.meta.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: Boolean(scopeKey) && (opts?.enabled ?? true),
  });

  const rows: DriverPayrollPreview[] = useFlattenInfinitePages(
    query.data?.pages,
    (page) => page.items ?? [],
  );

  return {
    ...query,
    rows,
    total: query.data?.pages[0]?.meta.total ?? 0,
  };
};
