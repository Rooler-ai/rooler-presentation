"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import {
  accountingFinancialTypesGet,
  accountingFinancialTypesList,
} from "@/shared/api/generated/accounting-financial-types/accounting-financial-types";
import type { AccountingFinancialTypesListParams } from "@/shared/api/generated/models";

import { financialTypeKeys } from "../api/query-keys";

/** List params minus the cursor field the hook manages itself. */
export type FinancialTypesQueryParams = Omit<AccountingFinancialTypesListParams, "page">;

/** Infinite financial-types list over the unified `{ items, meta }` envelope. */
export const useInfiniteFinancialTypesQuery = (params: FinancialTypesQueryParams = {}) => {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;

  return useInfiniteListQuery({
    queryKey: financialTypeKeys.list(scopeKey, { ...params, limit }),
    queryFn: (page) => accountingFinancialTypesList({ ...params, limit, page }),
    cutoff: "total",
    enabled: Boolean(scopeKey),
  });
};

/** Single financial type; disabled until a row is selected. */
export const useFinancialTypeDetailQuery = (typeUuid: string | null) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: financialTypeKeys.detail(scopeKey, typeUuid ?? ""),
    queryFn: () => accountingFinancialTypesGet(typeUuid as string),
    enabled: Boolean(scopeKey && typeUuid),
  });
};
