"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { reportsGetReceivablesAgingEndpoint } from "@/shared/api/generated/reports/reports";

import { receivablesReportKeys } from "../api/query-keys";

/**
 * AR aging matrix (QF-6) — one row per customer, outstanding balance split
 * into the standard buckets as of NOW (no date range: buckets shift daily off
 * each invoice's effective due date). A plain array, single fetch.
 */
export const useAgingReportQuery = () => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: receivablesReportKeys.sub(scopeKey, "aging"),
    queryFn: () => reportsGetReceivablesAgingEndpoint(),
    enabled: Boolean(scopeKey),
  });
};
