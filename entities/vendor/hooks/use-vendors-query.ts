import { useMemo } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { fetchAllPages } from "@/shared/api/pagination";
import { vendorsApi, type VendorsListParams } from "../api/vendor-requests";
import { vendorKeys } from "../api/query-keys";
import { mapApiVendorToRow } from "../model/vendor";

export type VendorsQueryParams = VendorsListParams;

const PAGE_SIZE = 50;

/** Infinite list — for the vendors table and the VendorSelector. */
export function useInfiniteVendorsQuery(params: VendorsQueryParams = {}) {
  const scopeKey = useScopeKey();

  const query = useInfiniteQuery({
    queryKey: vendorKeys.list(scopeKey, params),
    queryFn: ({ pageParam = 1 }) =>
      vendorsApi.listVendors({ ...params, page: pageParam as number, limit: PAGE_SIZE }),
    getNextPageParam: (lastPage) => (lastPage.meta?.has_next ? lastPage.meta.page + 1 : undefined),
    initialPageParam: 1,
    enabled: Boolean(scopeKey),
  });

  const rows = useFlattenInfinitePages(query.data?.pages, (p) =>
    (p.items ?? []).map(mapApiVendorToRow),
  );

  return {
    ...query,
    rows,
    total: query.data?.pages[0]?.meta?.total ?? 0,
    hasNext: query.hasNextPage,
  };
}

/** Single-page list — the simple hook other features (e.g. Bills) import for lookups. */
export function useVendorsQuery(params: VendorsQueryParams = {}) {
  const scopeKey = useScopeKey();

  const query = useQuery({
    queryKey: vendorKeys.list(scopeKey, params),
    queryFn: () => vendorsApi.listVendors(params),
    enabled: Boolean(scopeKey),
  });

  const rows = useMemo(() => (query.data?.items ?? []).map(mapApiVendorToRow), [query.data]);

  return { ...query, rows, total: query.data?.meta?.total ?? 0 };
}

/**
 * Full vendor directory — exhausts every page (backend caps `limit` at 100).
 * For uuid→name joins where a truncated single page would silently drop names
 * once a tenant crosses 100 vendors.
 */
export function useVendorDirectory() {
  const scopeKey = useScopeKey();

  const query = useQuery({
    queryKey: [...vendorKeys.all(scopeKey), "directory"],
    queryFn: () => fetchAllPages((pagination) => vendorsApi.listVendors(pagination)),
    enabled: Boolean(scopeKey),
  });

  const rows = useMemo(() => (query.data ?? []).map(mapApiVendorToRow), [query.data]);

  return { ...query, rows };
}
