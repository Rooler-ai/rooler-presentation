import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { fetchAllPagesUnion, MAX_PAGE_LIMIT } from "@/shared/api/pagination";
import { accountingApV2PayrollRunsTripsQueryConfig } from "@/shared/api/generated/accounting-—-ap-v2-payroll-runs/accounting-—-ap-v2-payroll-runs";
import { TripStatus, type TripPayrollPreview } from "@/shared/api/generated/models";
import { mergeFiltersJson, supportsFilter, useQueryConfig } from "@/shared/ui/query-filters";

import { apPayrollRunsApi } from "../api/ap-payroll-runs";
import { apPayrollRunsKeys } from "../api/query-keys";
import { buildPayrollPickerFilters } from "../lib/payroll-picker-filters";

/**
 * Querykit paths for the trip → driver seats. A trip seats a driver and a
 * co-driver and the `filters` envelope has no `$or`, so one driver's trips are
 * two reads unioned, not one.
 */
const TRIP_DRIVER_FILTER_FIELDS = ["first_driver.uuid", "secondary_driver.uuid"] as const;

/** Runaway guard on the drain below — far past one driver's trips in a pay period. */
const TRIPS_SCAN_MAX_PAGES = 10;

export interface DriverEligibleTripsParams {
  driverUuid: string;
  /**
   * A date window, sent only when both ends are given. The attach picker
   * leaves these out and carries the period in `extraFilters` instead (its
   * Period pill, seeded with the run's window and clearable — a late or
   * missed load can sit outside it); gate with `opts.enabled` until the
   * caller's own scope is ready, or the first read drains unscoped.
   */
  periodStart?: string | null;
  periodEnd?: string | null;
  /** The picker's own filters. The settlement's scope (status, seats) wins on a clash. */
  extraFilters?: string;
}

/**
 * Completed trips one driver can still be paid for inside a run's period — the
 * settlement's "Attach trip" picker.
 *
 * Scoped server-side: `period` + `trip_status` on every read, one read per seat,
 * unioned by trip uuid (a trip seating the driver twice appears once). Both
 * seats must be filterable or neither clause is sent — scoping by one seat alone
 * would silently drop the trips the driver ran as co-driver; unscoped, the
 * company's trips in the period are drained and narrowed below instead.
 *
 * Drained rather than paged: the panel still drops trips already on the
 * settlement, and a partially loaded list could show nothing while matches sit
 * on a later page.
 */
export const useDriverEligibleTripsQuery = (
  { driverUuid, periodStart, periodEnd, extraFilters }: DriverEligibleTripsParams,
  opts?: { enabled?: boolean },
) => {
  const scopeKey = useScopeKey();

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "ap-payroll-trips",
    accountingApV2PayrollRunsTripsQueryConfig,
  );
  const scopedByServer = TRIP_DRIVER_FILTER_FIELDS.every((field) =>
    supportsFilter(queryConfig, field, "$eq"),
  );
  const byStatus = supportsFilter(queryConfig, "trip_status", "$eq");

  const query = useQuery({
    // Every key sits under `eligibleTripsAll()`, so attach/detach refreshes it.
    queryKey: apPayrollRunsKeys.eligibleTrips(scopeKey, {
      _scan: "driver-trips",
      driver: scopedByServer ? driverUuid : "all",
      periodStart,
      periodEnd,
      byStatus,
      extraFilters,
    }),
    queryFn: () => {
      // Shallow merge, later wins — the panel's rules can narrow but never
      // widen the settlement's own scope.
      const base = mergeFiltersJson(
        extraFilters,
        buildPayrollPickerFilters({
          periodStart,
          periodEnd,
          tripStatus: byStatus ? TripStatus.completed : null,
        }),
      );
      const read =
        (filters?: string) =>
        ({ page, limit }: { page: number; limit: number }) =>
          apPayrollRunsApi
            .listEligibleTrips({ page, limit, filters, available_only: true })
            .then((res) => ({ items: res.items ?? [], meta: res.meta }));

      const variants = scopedByServer
        ? TRIP_DRIVER_FILTER_FIELDS.map((field) =>
            read(mergeFiltersJson(base, JSON.stringify({ [field]: { $eq: driverUuid } }))),
          )
        : [read(base)];

      return fetchAllPagesUnion(variants, (trip) => trip.uuid, {
        limit: MAX_PAGE_LIMIT,
        maxPages: TRIPS_SCAN_MAX_PAGES,
      });
    },
    // Wait for the config: firing early would drain the company's trips once,
    // then refetch the scoped reads the moment the filterable set arrives.
    enabled: (opts?.enabled ?? true) && Boolean(scopeKey && driverUuid) && !isConfigLoading,
  });

  // The whole scope when the server couldn't filter, and a cheap backstop when it did.
  const rows = useMemo<TripPayrollPreview[]>(
    () =>
      (query.data ?? []).filter(
        (trip) =>
          trip.trip_status === TripStatus.completed &&
          (trip.drivers ?? []).some((driver) => driver.uuid === driverUuid),
      ),
    [query.data, driverUuid],
  );

  return { ...query, rows, isLoading: query.isLoading || isConfigLoading };
};
