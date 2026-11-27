"use client";

import { useInfiniteQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { inventoryAssetsListCompanyInventoryAssets } from "@/shared/api/generated/inventory-assets/inventory-assets";
import type {
  InventoryAssetRead,
  InventoryAssetsListCompanyInventoryAssetsParams,
} from "@/shared/api/generated/models";

import { inventoryAssetKeys } from "../api/query-keys";

export type InventoryAssetsQueryParams = Omit<
  InventoryAssetsListCompanyInventoryAssetsParams,
  "page"
> & {
  /** Hold the request until the caller knows what to ask for (e.g. a runtime query-config). */
  enabled?: boolean;
};

/** Infinite inventory-assets list over the unified `{ items, meta }` envelope. */
export const useInfiniteInventoryAssetsQuery = (params: InventoryAssetsQueryParams = {}) => {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;
  const { enabled, ...rest } = params;

  const query = useInfiniteQuery({
    queryKey: inventoryAssetKeys.list(scopeKey, { ...rest, limit }),
    queryFn: ({ pageParam = 1 }) =>
      inventoryAssetsListCompanyInventoryAssets({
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

  const rows: InventoryAssetRead[] = useFlattenInfinitePages(
    query.data?.pages,
    (page) => page.items ?? [],
  );

  return { ...query, rows, total: query.data?.pages[0]?.meta.total ?? 0 };
};
