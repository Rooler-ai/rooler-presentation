import { useInfiniteQuery } from "@tanstack/react-query";

import { inspectionsKeys, useInspectionMatchesQuery } from "@/features/inspection";
import {
  inspectionsDriverInspectionsQueryConfig,
  inspectionsListDriverInspections,
} from "@/shared/api/generated/inspections/inspections";
import type {
  DriverInspectionsPage,
  InspectionsListDriverInspectionsParams,
} from "@/shared/api/generated/models";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useQueryConfig } from "@/shared/ui/query-filters";
import { useScopeKey } from "@/shared/tenancy";

export const DRIVER_INSPECTIONS_PAGE_SIZE = 25;

export type DriverInspectionsListParams = Pick<
  InspectionsListDriverInspectionsParams,
  "filters" | "sort" | "search"
>;

/**
 * The driver's Inspections tab read (`GET /safety/drivers/{uuid}/inspections`),
 * paged for the table's infinite scroll.
 *
 * The endpoint is page-based and each page repeats the tab-wide keys (cards,
 * open matches, crashes, score, window) next to its rows, so the first page
 * carries the summary and later pages only add rows. It sits under
 * `inspectionsKeys.driverTab(…)`, so every card action's refresh
 * (`inspectionsKeys.all`) refetches it.
 *
 */
export function useDriverInspectionsTabInfiniteQuery(
  driverUuid: string,
  params: DriverInspectionsListParams = {},
  { enabled = true }: { enabled?: boolean } = {},
) {
  const scopeKey = useScopeKey();
  const baseParams: InspectionsListDriverInspectionsParams = {
    limit: DRIVER_INSPECTIONS_PAGE_SIZE,
    ...(params.filters ? { filters: params.filters } : {}),
    ...(params.sort ? { sort: params.sort } : {}),
    ...(params.search?.trim() ? { search: params.search.trim() } : {}),
  };

  const query = useInfiniteQuery({
    queryKey: inspectionsKeys.driverTab(scopeKey, driverUuid, { ...baseParams, _infinite: true }),
    queryFn: ({ pageParam }) =>
      inspectionsListDriverInspections(driverUuid, { ...baseParams, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (lastPage: DriverInspectionsPage) =>
      lastPage.meta.has_next ? lastPage.meta.page + 1 : undefined,
    enabled: enabled && Boolean(scopeKey && driverUuid),
    // Narrowing the list keeps the summary and the old rows on screen until
    // the new page lands, instead of flashing the whole tab to a skeleton.
    placeholderData: (previous) => previous,
  });

  const rows = useFlattenInfinitePages(query.data?.pages, (page) => page.items ?? []);
  const summary = query.data?.pages[0];

  return { ...query, rows, summary };
}

/** The list's querykit allowlist (the `Inspection` model's — the inspections board's own). */
export function useDriverInspectionsQueryConfig(driverUuid: string) {
  return useQueryConfig("driver-inspections", () =>
    inspectionsDriverInspectionsQueryConfig(driverUuid),
  );
}

/**
 * The Inspections tab's badge: how many open "Needs a person" cards offer this
 * driver — the card list's `meta.total` at `limit: 1`, so the driver page
 * doesn't load the whole tab just for the chip. `undefined` — no chip —
 * without `inspection:read`, while loading, or at zero (a "0" chip reads as noise).
 */
export function useDriverInspectionsBadgeCount(driverUuid: string): number | undefined {
  const canRead = useCan(PERMISSIONS.INSPECTION_READ);
  const { data, isPlaceholderData } = useInspectionMatchesQuery({
    driverUuid,
    limit: 1,
    enabled: canRead,
  });
  // A placeholder is the previous driver's count — no chip until this one's lands.
  const count = canRead && !isPlaceholderData ? (data?.meta.total ?? 0) : 0;
  return count > 0 ? count : undefined;
}
