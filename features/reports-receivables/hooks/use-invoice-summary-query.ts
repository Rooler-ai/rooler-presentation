"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { reportsGetReceivablesInvoiceSummaryEndpoint } from "@/shared/api/generated/reports/reports";

import { receivablesReportKeys } from "../api/query-keys";

/**
 * Invoice Reports matrix (QF-3) — one row per customer over an inclusive date
 * range: balance going in, invoiced and paid inside the window, balance coming
 * out. A plain array, not a paginated envelope, so this is a single fetch.
 *
 * Both dates are required by the endpoint — the query stays idle until the
 * range is complete.
 */
export const useInvoiceSummaryQuery = (startDate: string, endDate: string) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: receivablesReportKeys.sub(scopeKey, "invoice-summary", startDate, endDate),
    queryFn: () =>
      reportsGetReceivablesInvoiceSummaryEndpoint({ start_date: startDate, end_date: endDate }),
    enabled: Boolean(scopeKey && startDate && endDate),
  });
};
