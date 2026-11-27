"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { fetchAllPages } from "@/shared/api/pagination";
import { accountingLedgerCategoriesList } from "@/shared/api/generated/accounting-—-ledger-categories/accounting-—-ledger-categories";
import type { TransactionCategoryRead } from "@/shared/api/generated/models";

import { transactionKeys } from "../api/query-keys";

export interface CategoryOption {
  uuid: string;
  name: string;
}

/**
 * Active transaction categories for the create form's category select. Loaded
 * from the existing ledger categories endpoint and mapped to `{ uuid, name }`.
 */
export const useTransactionCategoriesQuery = (opts?: { enabled?: boolean }) => {
  const scopeKey = useScopeKey();

  const query = useQuery({
    queryKey: transactionKeys.categories(scopeKey),
    // The select needs the full category set — backend caps `limit` at 100,
    // so exhaust the pages instead of silently truncating at one.
    queryFn: () => fetchAllPages((pagination) => accountingLedgerCategoriesList(pagination)),
    enabled: opts?.enabled !== undefined ? opts.enabled : Boolean(scopeKey),
  });

  const options: CategoryOption[] = useMemo(
    () =>
      (query.data ?? []).map((category: TransactionCategoryRead) => ({
        uuid: category.uuid,
        name: category.name,
      })),
    [query.data],
  );

  return { ...query, options };
};
