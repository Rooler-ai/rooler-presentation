"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  inventoryAssetsListInventoryAssetReports,
  inventoryAssetsResolveInventoryAssetReport,
} from "@/shared/api/generated/inventory-assets/inventory-assets";
import type {
  InventoryAssetReportRead,
  InventoryAssetReportResolve,
  InventoryAssetsListInventoryAssetReportsParams,
} from "@/shared/api/generated/models";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { httpStatusOf } from "@/shared/lib";
import { useScopeKey } from "@/shared/tenancy";

import { inventoryAssetKeys } from "../api/query-keys";
import { OPEN_REPORTS_FILTER } from "../model/reports";

export type InventoryAssetReportsQueryParams = Omit<
  InventoryAssetsListInventoryAssetReportsParams,
  "page"
> & {
  enabled?: boolean;
};

/** Drivers' lost / damaged reports, newest first, over the `{ items, meta }` envelope. */
export const useInfiniteInventoryAssetReportsQuery = (
  params: InventoryAssetReportsQueryParams = {},
) => {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;
  const { enabled, ...rest } = params;

  const query = useInfiniteQuery({
    queryKey: inventoryAssetKeys.reports(scopeKey, { ...rest, limit }),
    queryFn: ({ pageParam = 1 }) =>
      inventoryAssetsListInventoryAssetReports({
        ...rest,
        page: pageParam as number,
        limit,
      }),
    getNextPageParam: (lastPage) => {
      const loaded = lastPage.meta.page * lastPage.meta.limit;
      return loaded < lastPage.meta.total ? lastPage.meta.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: Boolean(scopeKey) && enabled !== false,
  });

  const rows: InventoryAssetReportRead[] = useFlattenInfinitePages(
    query.data?.pages,
    (page) => page.items ?? [],
  );

  return { ...query, rows, total: query.data?.pages[0]?.meta.total ?? 0 };
};

/** How many reports wait for the office (`status = open`, one row asked, `meta.total` read). */
export const useOpenInventoryAssetReportsCount = (options: { enabled?: boolean } = {}) => {
  const scopeKey = useScopeKey();
  const params = { filters: OPEN_REPORTS_FILTER, limit: 1, page: 1 };
  return useQuery({
    queryKey: inventoryAssetKeys.reports(scopeKey, { ...params, count: true }),
    queryFn: () => inventoryAssetsListInventoryAssetReports(params),
    select: (page) => page.meta.total,
    enabled: Boolean(scopeKey) && options.enabled !== false,
  });
};

/**
 * `POST …/reports/{uuid}/resolve` — closes the report with a note; changes
 * nothing on the asset. Sweeps the feature's cache (the report lists, the
 * open count and the assets) on success and on a 409 (already resolved
 * elsewhere: the lists are stale). Errors are the caller's to show.
 */
export function useResolveInventoryAssetReportMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const invalidate = () =>
    void queryClient.invalidateQueries({ queryKey: inventoryAssetKeys.all(scopeKey) });
  return useMutation({
    mutationFn: ({ uuid, body }: { uuid: string; body: InventoryAssetReportResolve }) =>
      inventoryAssetsResolveInventoryAssetReport(uuid, body),
    onSuccess: invalidate,
    onError: (error) => {
      if (httpStatusOf(error) === 409) invalidate();
    },
  });
}
