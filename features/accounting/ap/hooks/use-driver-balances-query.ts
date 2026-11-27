import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import {
  AccountingApV2BalancesListParty,
  BalanceStatus,
  type BalanceRead,
  type DriverWithBalances,
  type VendorWithBalances,
} from "@/shared/api/generated/models";
import { mergeFiltersJson } from "@/shared/ui/query-filters";

import { apDriverBalancesApi } from "../api/ap-driver-balances";
import { apDriverBalancesKeys } from "../api/query-keys";

const PAGE_SIZE = 50;

/** Single driver balance (detail page). */
export function useDriverBalanceQuery(balanceUuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: apDriverBalancesKeys.detail(scopeKey, balanceUuid ?? ""),
    queryFn: () => apDriverBalancesApi.get(balanceUuid!),
    enabled: Boolean(scopeKey) && Boolean(balanceUuid),
  });
}

export interface DriverBalancesQueryParams {
  /** Scope to a single driver. Omit for all drivers. At most one of driver/vendor. */
  driverUuid?: string | null;
  /** Scope to a single vendor. Omit for all vendors. At most one of driver/vendor. */
  vendorUuid?: string | null;
  /** Defaults to `open`; pass `null` for any status. */
  status?: BalanceStatus | null;
  /** Pre-built JSON envelope from the QueryFilterPanel — merged with the
   * domain-derived status / driver / vendor filters (panel wins on key conflict). */
  filters?: string | null;
  /** Server-side search across the model's declared searchable fields. */
  search?: string | null;
}

const buildDriverBalanceFilters = (params: {
  status?: BalanceStatus | null;
  driverUuid?: string | null;
  vendorUuid?: string | null;
}): string | undefined => {
  const filters: Record<string, { $eq: string }> = {};
  if (params.status) filters.status = { $eq: params.status };
  if (params.driverUuid) filters["driver.uuid"] = { $eq: params.driverUuid };
  if (params.vendorUuid) filters["vendor.uuid"] = { $eq: params.vendorUuid };
  return Object.keys(filters).length ? JSON.stringify(filters) : undefined;
};

/** Driver or vendor balances (AP domain). Defaults to open balances; pass
 * `driverUuid` or `vendorUuid` to scope to one holder. */
export function useInfiniteDriverBalancesQuery(params: DriverBalancesQueryParams = {}) {
  const scopeKey = useScopeKey();
  const status = params.status === undefined ? BalanceStatus.open : params.status;
  const driverUuid = params.driverUuid ?? undefined;
  const vendorUuid = params.vendorUuid ?? undefined;
  // `GET /balances` scopes to ONE party server-side before filters even run,
  // and defaults to `driver` (its original, pre-vendor behaviour) — so a
  // `vendor.uuid` filter against the default scope silently matches nothing
  // rather than 400ing. Vendor-scoped calls have to say so explicitly.
  const party = vendorUuid
    ? AccountingApV2BalancesListParty.vendor
    : AccountingApV2BalancesListParty.driver;
  const internal = buildDriverBalanceFilters({ status, driverUuid, vendorUuid });
  const filters = mergeFiltersJson(internal, params.filters);
  const search = params.search?.trim() || undefined;

  const query = useInfiniteQuery({
    queryKey: apDriverBalancesKeys.list(scopeKey, {
      party,
      status,
      driver_uuid: driverUuid,
      vendor_uuid: vendorUuid,
      filters,
      search,
    }),
    queryFn: ({ pageParam = 1 }) =>
      apDriverBalancesApi.list({
        party,
        ...(filters ? { filters } : {}),
        ...(search ? { search } : {}),
        page: pageParam as number,
        limit: PAGE_SIZE,
      }),
    getNextPageParam: (lastPage) => {
      const loaded = lastPage.meta.page * lastPage.meta.limit;
      return loaded < lastPage.meta.total ? lastPage.meta.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: Boolean(scopeKey),
  });

  const rows: BalanceRead[] = useFlattenInfinitePages(query.data?.pages, (p) => p.items ?? []);

  return {
    ...query,
    rows,
    hasNext: query.hasNextPage,
    total: query.data?.pages[0]?.meta.total ?? rows.length,
  };
}

/** Aggregate totals across balances (optionally scoped to a status). Defaults to
 * `open`; pass `null` to omit the status filter. */
export function useDriverBalancesSummaryQuery(params: { status?: BalanceStatus | null } = {}) {
  const scopeKey = useScopeKey();
  const status = params.status === undefined ? BalanceStatus.open : params.status;

  return useQuery({
    queryKey: apDriverBalancesKeys.summary(scopeKey, { status }),
    queryFn: () => apDriverBalancesApi.summary({ status: status ?? undefined }),
    enabled: Boolean(scopeKey),
  });
}

export interface DriversWithBalancesQueryParams {
  /** Defaults to `open`; pass `null` for any status. */
  status?: BalanceStatus | null;
  /** Unified-envelope JSON filters (from `QueryFilterPanel` rules). */
  filters?: string | null;
}

/** Drivers with outstanding balances, aggregated per driver (one row per driver).
 * Powers the driver-balances landing table. */
export function useInfiniteDriversWithBalancesQuery(params: DriversWithBalancesQueryParams = {}) {
  const scopeKey = useScopeKey();
  const status = params.status === undefined ? BalanceStatus.open : params.status;
  const filters = params.filters ?? null;

  const query = useInfiniteQuery({
    queryKey: apDriverBalancesKeys.driversList(scopeKey, { status, filters }),
    queryFn: ({ pageParam = 1 }) =>
      apDriverBalancesApi.drivers({
        status: status ?? undefined,
        filters: filters ?? undefined,
        page: pageParam as number,
        limit: PAGE_SIZE,
      }),
    getNextPageParam: (lastPage) => {
      const loaded = lastPage.meta.page * lastPage.meta.limit;
      return loaded < lastPage.meta.total ? lastPage.meta.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: Boolean(scopeKey),
  });

  const rows: DriverWithBalances[] = useFlattenInfinitePages(
    query.data?.pages,
    (p) => p.items ?? [],
  );

  return {
    ...query,
    rows,
    hasNext: query.hasNextPage,
    total: query.data?.pages[0]?.meta.total ?? rows.length,
  };
}

export interface VendorsWithBalancesQueryParams {
  /** Defaults to `open`; pass `null` for any status. */
  status?: BalanceStatus | null;
  /** Unified-envelope JSON filters (from `QueryFilterPanel` rules). */
  filters?: string | null;
}

/** Vendors with outstanding balances, aggregated per vendor (one row per
 * vendor) — the vendor twin of `useInfiniteDriversWithBalancesQuery`. Powers
 * the vendor-balances landing table. */
export function useInfiniteVendorsWithBalancesQuery(params: VendorsWithBalancesQueryParams = {}) {
  const scopeKey = useScopeKey();
  const status = params.status === undefined ? BalanceStatus.open : params.status;
  const filters = params.filters ?? null;

  const query = useInfiniteQuery({
    queryKey: apDriverBalancesKeys.vendorsList(scopeKey, { status, filters }),
    queryFn: ({ pageParam = 1 }) =>
      apDriverBalancesApi.vendors({
        status: status ?? undefined,
        filters: filters ?? undefined,
        page: pageParam as number,
        limit: PAGE_SIZE,
      }),
    getNextPageParam: (lastPage) => {
      const loaded = lastPage.meta.page * lastPage.meta.limit;
      return loaded < lastPage.meta.total ? lastPage.meta.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: Boolean(scopeKey),
  });

  const rows: VendorWithBalances[] = useFlattenInfinitePages(
    query.data?.pages,
    (p) => p.items ?? [],
  );

  return {
    ...query,
    rows,
    hasNext: query.hasNextPage,
    total: query.data?.pages[0]?.meta.total ?? rows.length,
  };
}
