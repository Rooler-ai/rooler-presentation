"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { fleetMaintenanceApi } from "../api/requests";
import { fleetMaintenanceKeys } from "../api/query-keys";
import type { MaintenanceListRead } from "../model/types";

/** Backend caps `limit` at 100. */
const CALENDAR_LIMIT = 100;

/**
 * Maintenance items for the Calendar view, mapped by `next_due_date` client-side.
 *
 * NOTE: the documented server-side `next_due_date` range filter currently 500s
 * on the backend, so we fetch the list unfiltered and let {@link EventCalendar}
 * page months locally. Once the filter is fixed we can re-scope per visible month
 * (and lift the 100-item ceiling).
 *
 * `filters` is the board's own filter param (filter panel + quick filters): the
 * calendar is another face of the same list, so it must show the same subset.
 */
export function useMaintenanceCalendarQuery({ filters }: { filters?: string } = {}) {
  const scopeKey = useScopeKey();

  const query = useQuery({
    queryKey: fleetMaintenanceKeys.calendar(scopeKey, { filters: filters || null }),
    queryFn: () =>
      fleetMaintenanceApi.list({ filters: filters || undefined, page: 1, limit: CALENDAR_LIMIT }),
    // Keep the month on screen while a changed filter loads, instead of
    // blanking the grid between two subsets.
    placeholderData: keepPreviousData,
    enabled: Boolean(scopeKey),
  });

  const items: MaintenanceListRead[] = query.data?.items ?? [];

  return { ...query, items };
}
