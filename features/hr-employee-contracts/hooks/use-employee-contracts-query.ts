"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { employeeContractKeys } from "@/entities/employee";
import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import {
  accountingEmployeeContractsGetEmployeeContract,
  accountingEmployeeContractsListEmployeeContracts,
} from "@/shared/api/generated/accounting-employee-contracts/accounting-employee-contracts";
import type {
  AccountingEmployeeContractsListEmployeeContractsParams,
  EmployeeContractRead,
} from "@/shared/api/generated/models";

/** List params minus the cursor field the hook manages itself. */
export type EmployeeContractsQueryParams = Omit<
  AccountingEmployeeContractsListEmployeeContractsParams,
  "page"
>;

/** Infinite list of employee contracts — the same envelope walk as driver and owner contracts. */
export const useInfiniteEmployeeContractsQuery = (
  params: EmployeeContractsQueryParams = {},
  options: { enabled?: boolean } = {},
) => {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;

  const query = useInfiniteQuery({
    queryKey: employeeContractKeys.list(scopeKey, { ...params, limit }),
    queryFn: ({ pageParam = 1 }) =>
      accountingEmployeeContractsListEmployeeContracts({
        ...params,
        limit,
        page: pageParam as number,
      }),
    getNextPageParam: (lastPage) => {
      const loaded = lastPage.meta.page * lastPage.meta.limit;
      return loaded < lastPage.meta.total ? lastPage.meta.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: Boolean(scopeKey) && (options.enabled ?? true),
  });

  const rows: EmployeeContractRead[] = useFlattenInfinitePages(
    query.data?.pages,
    (page) => page.items ?? [],
  );

  return { ...query, rows, total: query.data?.pages[0]?.meta.total ?? 0 };
};

/** One contract by uuid — for a link that opens it (`?contract=`); off without a uuid. */
export const useEmployeeContractQuery = (contractUuid: string | null) => {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: employeeContractKeys.detail(scopeKey, contractUuid ?? ""),
    queryFn: () => accountingEmployeeContractsGetEmployeeContract(contractUuid!),
    enabled: Boolean(scopeKey) && Boolean(contractUuid),
    retry: false,
  });
};
