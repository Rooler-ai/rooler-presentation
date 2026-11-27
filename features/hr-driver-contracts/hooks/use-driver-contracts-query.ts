"use client";

import { useInfiniteQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { accountingDriverContractsListContracts } from "@/shared/api/generated/accounting-driver-contracts/accounting-driver-contracts";
import type {
  AccountingDriverContractsListContractsParams,
  DriverContractRead,
} from "@/shared/api/generated/models";

import { driverContractKeys } from "../api/query-keys";

/** List params minus the cursor field the hook manages itself. */
export type DriverContractsQueryParams = Omit<AccountingDriverContractsListContractsParams, "page">;

/**
 * Infinite list of driver contracts flattened into table rows. The endpoint
 * returns the standard `{ items, meta }` envelope; pages are advanced by
 * `page`/`limit` and the next cursor is the next page index while still below
 * `meta.total`.
 */
export const useInfiniteDriverContractsQuery = (params: DriverContractsQueryParams = {}) => {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;

  const query = useInfiniteQuery({
    queryKey: driverContractKeys.list(scopeKey, { ...params, limit }),
    queryFn: ({ pageParam = 1 }) =>
      accountingDriverContractsListContracts({
        ...params,
        limit,
        page: pageParam as number,
      }),
    getNextPageParam: (lastPage) => {
      const loaded = lastPage.meta.page * lastPage.meta.limit;
      return loaded < lastPage.meta.total ? lastPage.meta.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: Boolean(scopeKey),
  });

  const rows: DriverContractRead[] = useFlattenInfinitePages(
    query.data?.pages,
    (page) => page.items ?? [],
  );

  return { ...query, rows, total: query.data?.pages[0]?.meta.total ?? 0 };
};
