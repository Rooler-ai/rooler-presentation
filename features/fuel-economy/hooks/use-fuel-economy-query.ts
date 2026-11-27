"use client";

import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { fuelTransactionsList } from "@/shared/api/generated/fuel-transactions/fuel-transactions";
import { trucksMpgListTrucksMpg } from "@/shared/api/generated/trucks-mpg/trucks-mpg";
import type { MapStatus, MpgSort } from "@/shared/api/generated/models";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { useScopeKey } from "@/shared/tenancy";

import { fuelEconomyKeys } from "../api/query-keys";
import {
  LOW_DEF_PCT,
  LOW_FUEL_PCT,
  MPG_GAP_THRESHOLD_PCT,
  periodRange,
  toFillLines,
  toFleetSummary,
  type FuelEconomyPeriod,
  type FuelEconomyRow,
  type MpgSource,
} from "../model/fuel-economy";

/** How often the board asks again. There is no realtime event for MPG, so it polls. */
export const FUEL_ECONOMY_REFRESH_MS = 60_000;

const PAGE_SIZE = 50;

/** What narrows the fleet before any of the alarm filters: the same for the rows and the cards. */
export type FuelEconomyScopeParams = {
  period: FuelEconomyPeriod;
  status: MapStatus | null;
  source: MpgSource | null;
  search: string;
};

export type FuelEconomyQueryParams = FuelEconomyScopeParams & {
  /** Only trucks whose fuel-card MPG sits under the ELD's by the threshold (`min_gap_pct`). */
  gapOnly: boolean;
  /** Only trucks at or under the low-fuel line (`fuel_below_pct`). */
  lowFuelOnly: boolean;
  /** Only trucks at or under the low-DEF line (`def_below_pct`). */
  lowDefOnly: boolean;
  /** `field:dir` from `useUrlTableSort` (`mpg:asc`); the endpoint takes the two apart. */
  sort: string | undefined;
};

const SORTS: readonly string[] = [
  "truck_number",
  "mpg",
  "mpg_gap",
  "range",
  "fuel_level",
  "def_level",
] satisfies MpgSort[];

const splitSort = (sort: string | undefined): { sort?: MpgSort; order?: string } => {
  const [field, direction] = (sort ?? "").split(",")[0]?.split(":") ?? [];
  if (!field || !SORTS.includes(field)) return {};
  return { sort: field as MpgSort, order: direction === "desc" ? "desc" : "asc" };
};

const scopeRequest = (params: FuelEconomyScopeParams) => ({
  ...periodRange(params.period),
  search: params.search || undefined,
  status: params.status ? [params.status] : undefined,
  mpg_source: params.source ?? undefined,
});

/**
 * The board's rows (`GET /fleet/trucks/mpg`), page after page as the table
 * scrolls. It refreshes itself every minute while the tab is on screen — every
 * loaded page, in place, with the rows kept on screen meanwhile — and the dates
 * of the period are worked out per request, so "the last 30 days" still ends
 * today on a board left open overnight.
 */
export function useFuelEconomyQuery(params: FuelEconomyQueryParams) {
  const scopeKey = useScopeKey();

  const query = useInfiniteQuery({
    queryKey: fuelEconomyKeys.list(scopeKey, params),
    queryFn: ({ pageParam }) =>
      trucksMpgListTrucksMpg({
        ...scopeRequest(params),
        ...splitSort(params.sort),
        min_gap_pct: params.gapOnly ? MPG_GAP_THRESHOLD_PCT : undefined,
        fuel_below_pct: params.lowFuelOnly ? LOW_FUEL_PCT : undefined,
        def_below_pct: params.lowDefOnly ? LOW_DEF_PCT : undefined,
        page: pageParam,
        limit: PAGE_SIZE,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.meta.has_next ? lastPage.meta.page + 1 : undefined),
    enabled: Boolean(scopeKey),
    placeholderData: keepPreviousData,
    refetchInterval: FUEL_ECONOMY_REFRESH_MS,
    refetchIntervalInBackground: false,
  });

  const rows: FuelEconomyRow[] = useFlattenInfinitePages(
    query.data?.pages,
    (page) => page.items ?? [],
  );

  return { ...query, rows, total: query.data?.pages[0]?.meta.total ?? 0 };
}

/**
 * The counts the cards over the table show. The endpoint counts "low fuel",
 * "low DEF" and "over the gap" only against a threshold it is sent, and a
 * threshold also narrows the rows — so the cards ask on their own: all three
 * thresholds, one row, and only the summary is read. The counts cover every
 * truck the period, status, source and search match, whichever card is pressed.
 */
export function useFuelEconomySummary(params: FuelEconomyScopeParams) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: fuelEconomyKeys.sub(scopeKey, "summary", params),
    queryFn: () =>
      trucksMpgListTrucksMpg({
        ...scopeRequest(params),
        min_gap_pct: MPG_GAP_THRESHOLD_PCT,
        fuel_below_pct: LOW_FUEL_PCT,
        def_below_pct: LOW_DEF_PCT,
        page: 1,
        limit: 1,
      }),
    select: (page) => toFleetSummary(page.summary, page.gap_summary),
    enabled: Boolean(scopeKey),
    placeholderData: keepPreviousData,
    refetchInterval: FUEL_ECONOMY_REFRESH_MS,
    refetchIntervalInBackground: false,
  });
}

/**
 * The fills a truck's fuel-card MPG was worked out from (`fill_uuids`), for
 * the detail drawer. Asked only once the drawer shows a truck that has some.
 */
export function useFuelEconomyFills(fillUuids: readonly string[] | null | undefined) {
  const scopeKey = useScopeKey();
  const uuids = [...(fillUuids ?? [])].sort();

  return useQuery({
    queryKey: fuelEconomyKeys.sub(scopeKey, "fills", uuids),
    queryFn: () =>
      fuelTransactionsList({
        filters: JSON.stringify({ uuid: { $in: uuids } }),
        page: 1,
        limit: 100,
      }),
    select: (page) => toFillLines(page.items ?? []),
    enabled: Boolean(scopeKey) && uuids.length > 0,
    staleTime: 5 * 60_000,
  });
}
