import { useInfiniteQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import type {
  AccountingApV2PayrollRunsListTripsParams,
  TripPayrollPreview,
} from "@/shared/api/generated/models";

import { apPayrollRunsApi } from "../api/ap-payroll-runs";
import { apPayrollRunsKeys } from "../api/query-keys";

export type EligibleTripsQueryParams = Omit<AccountingApV2PayrollRunsListTripsParams, "page">;

/**
 * Trips that can be pulled into a payroll run — one row per **trip** (a relay
 * load lists both legs), `uuid` being what `POST /payroll-runs` takes in
 * `trip_uuids`.
 *
 * The endpoint is a standard paginated list now, so this pages like every other
 * infinite table. The window is a `filters` clause (`buildPayrollPickerFilters`)
 * with no default — callers that want one must send it.
 *
 * Pages are 200 rows (the endpoint's max), so a week's trips usually land in a
 * single request. One driver's trips for a settlement read through
 * `useDriverEligibleTripsQuery` instead.
 */
export const useEligibleTripsQuery = (
  params: EligibleTripsQueryParams,
  opts?: { enabled?: boolean },
) => {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 200;

  const query = useInfiniteQuery({
    queryKey: apPayrollRunsKeys.eligibleTrips(scopeKey, { ...params, limit }),
    queryFn: ({ pageParam = 1 }) =>
      apPayrollRunsApi.listEligibleTrips({ ...params, page: pageParam as number, limit }),
    getNextPageParam: (lastPage) => {
      const loaded = lastPage.meta.page * lastPage.meta.limit;
      return loaded < lastPage.meta.total ? lastPage.meta.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: Boolean(scopeKey) && (opts?.enabled ?? true),
  });

  const rows: TripPayrollPreview[] = useFlattenInfinitePages(
    query.data?.pages,
    (page) => page.items ?? [],
  );

  return {
    ...query,
    rows,
    total: query.data?.pages[0]?.meta.total ?? 0,
  };
};
