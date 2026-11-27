"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { tollTransactionsGetCompanyToll } from "@/shared/api/generated/toll-transactions/toll-transactions";

import { tollKeys } from "../api/query-keys";

/** Single toll for the detail drawer; disabled until a row is selected. */
export const useTollDetailQuery = (tollUuid: string | null) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: tollKeys.detail(scopeKey, tollUuid ?? ""),
    queryFn: () => tollTransactionsGetCompanyToll(tollUuid as string),
    enabled: Boolean(scopeKey && tollUuid),
  });
};
