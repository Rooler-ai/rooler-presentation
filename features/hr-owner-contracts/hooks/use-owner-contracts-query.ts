"use client";

import { useInfiniteQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { accountingOwnerContractsList } from "@/shared/api/generated/accounting-owner-contracts/accounting-owner-contracts";
import type {
  AccountingOwnerContractsListParams,
  OwnerContractRead,
} from "@/shared/api/generated/models";

import { ownerContractKeys } from "../api/query-keys";

/** List params minus the cursor field the hook manages itself. */
export type OwnerContractsQueryParams = Omit<AccountingOwnerContractsListParams, "page">;

/** Infinite list of owner contracts — same envelope walk as driver contracts. */
export const useInfiniteOwnerContractsQuery = (params: OwnerContractsQueryParams = {}) => {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;

  const query = useInfiniteQuery({
    queryKey: ownerContractKeys.list(scopeKey, { ...params, limit }),
    queryFn: ({ pageParam = 1 }) =>
      accountingOwnerContractsList({ ...params, limit, page: pageParam as number }),
    getNextPageParam: (lastPage) => {
      const loaded = lastPage.meta.page * lastPage.meta.limit;
      return loaded < lastPage.meta.total ? lastPage.meta.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: Boolean(scopeKey),
  });

  const rows: OwnerContractRead[] = useFlattenInfinitePages(
    query.data?.pages,
    (page) => page.items ?? [],
  );

  return { ...query, rows, total: query.data?.pages[0]?.meta.total ?? 0 };
};
