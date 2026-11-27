"use client";

import { useMemo } from "react";
import { useInfiniteQuery, useQuery, type UseQueryOptions } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { fetchAllPages, MAX_PAGE_LIMIT } from "@/shared/api/pagination";
import type {
  AccountingApV2RecurringChargesListParams,
  PageRecurringChargeRead,
} from "@/shared/api/generated/models";

import { recurringChargesApi } from "../api/recurring-charges";
import { recurringChargesKeys } from "../api/query-keys";
import {
  mapRecurringChargeToRow,
  type RecurringChargeRow,
  type RecurringChargeTargetKind,
} from "../model/recurring-charge";

export type RecurringChargesQueryParams = AccountingApV2RecurringChargesListParams;

/**
 * Runaway guard on the drain below — recurring charges are roster-scale (one
 * per driver/vehicle per financial type), not transactional-scale, so this is
 * far past any real company's count.
 */
const TARGET_KIND_SCAN_MAX_PAGES = 20;

export type UseRecurringChargesQueryOptions = Pick<
  UseQueryOptions<PageRecurringChargeRead>,
  "refetchInterval"
>;

/** Infinite list flattened into rows for the table. */
export const useInfiniteRecurringChargesQuery = (
  params: Omit<RecurringChargesQueryParams, "page"> = {},
  { enabled = true }: { enabled?: boolean } = {},
) => {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;

  const query = useInfiniteQuery({
    queryKey: recurringChargesKeys.list(scopeKey, { ...params, limit }),
    queryFn: ({ pageParam = 1 }) =>
      recurringChargesApi.list({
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

  const rows: RecurringChargeRow[] = useFlattenInfinitePages(query.data?.pages, (page) =>
    (page.items ?? []).map(mapRecurringChargeToRow),
  );

  return { ...query, rows, total: query.data?.pages[0]?.meta.total ?? 0 };
};

/**
 * Every recurring charge of one target kind (driver / truck / trailer),
 * company-wide — the Settings recurring-charges page's per-target tabs.
 *
 * Not server-filtered: `$isnull` only ever serializes `true` in this
 * codebase's querykit integration (`shared/ui/query-filters/model/serialize.ts`
 * ignores any other value), so there is no proven way to ask the list
 * endpoint for "target IS NOT NULL" — sending it anyway risks the inverse
 * (every row where the OTHER two targets are null, i.e. everything but this
 * kind). Drains the company's full list instead and narrows client-side by
 * which of `driver_uuid`/`truck_uuid`/`trailer_uuid` the row actually has —
 * the same degrade `useVehicleRecurringChargesQuery` uses when a filter
 * isn't provably supported, just company-wide instead of one vehicle.
 */
export const useRecurringChargesByTargetQuery = (
  targetKind: RecurringChargeTargetKind | undefined,
  params: Omit<RecurringChargesQueryParams, "page" | "limit"> = {},
) => {
  const scopeKey = useScopeKey();
  const filters = params.filters;

  const query = useQuery({
    queryKey: recurringChargesKeys.list(scopeKey, {
      _scan: "by-target-kind",
      targetKind,
      filters,
    }),
    queryFn: () =>
      fetchAllPages(({ page, limit }) => recurringChargesApi.list({ ...params, page, limit }), {
        limit: MAX_PAGE_LIMIT,
        maxPages: TARGET_KIND_SCAN_MAX_PAGES,
      }),
    enabled: Boolean(scopeKey) && Boolean(targetKind),
  });

  const rows: RecurringChargeRow[] = useMemo(() => {
    const mapped = (query.data ?? []).map(mapRecurringChargeToRow);
    if (targetKind === "truck") return mapped.filter((row) => Boolean(row.truck_uuid));
    if (targetKind === "trailer") return mapped.filter((row) => Boolean(row.trailer_uuid));
    if (targetKind === "driver") return mapped.filter((row) => Boolean(row.driver_uuid));
    return mapped;
  }, [query.data, targetKind]);

  return { ...query, rows };
};

export const useRecurringChargeQuery = (recUuid: string | null) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: recurringChargesKeys.detail(scopeKey, recUuid ?? ""),
    queryFn: () => recurringChargesApi.get(recUuid!),
    enabled: Boolean(scopeKey) && Boolean(recUuid),
  });
};

/**
 * A vehicle-targeted charge's scheduled company payments. Reading this
 * materializes any period that has come due since last time, so it must
 * refetch on every open rather than serve a stale cached list — the same
 * reasoning as the charge-tariff re-apply preview.
 */
export const useRecurringChargePaymentsQuery = (recUuid: string | null, enabled: boolean) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: recurringChargesKeys.payments(scopeKey, recUuid ?? ""),
    queryFn: () => recurringChargesApi.payments(recUuid!),
    enabled: Boolean(scopeKey) && Boolean(recUuid) && enabled,
    staleTime: 0,
    refetchOnMount: "always",
  });
};

/**
 * Who already holds an active charge of a financial type, in the selected
 * companies (`GET …/recurring-charges/enrolled`, `ap_payroll:read`). The create
 * form reads it when the type is picked, so it never offers a driver, truck or
 * trailer the create would refuse (409 `already_enrolled`). Never served stale:
 * a charge someone else made a moment ago must show.
 */
export const useRecurringChargeEnrolledQuery = (
  financialTypeUuid: string | null | undefined,
  { enabled = true }: { enabled?: boolean } = {},
) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: recurringChargesKeys.enrolled(scopeKey, financialTypeUuid ?? ""),
    queryFn: () => recurringChargesApi.enrolled(financialTypeUuid as string),
    enabled: Boolean(scopeKey) && Boolean(financialTypeUuid) && enabled,
    staleTime: 0,
  });
};
