import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

import {
  getArInvoiceAging,
  getArInvoicedVsCollected,
  getArInvoicesUpcoming,
  getOtherDeposits,
  type ArRangeFilters,
} from "../api/receivables-ar";
import type { AnalyticsPeriod } from "../model/types";
import { getAnalyticsRange } from "./use-analytics";

/**
 * Section-local keys under the shared "analytics" root — invalidating the
 * root still sweeps these; the "receivables-ar" segment keeps them from
 * colliding with the dashboard datasets in `api/query-keys.ts`.
 */
const base = createQueryKeys("analytics");
const arKey = (dataset: string) => (scopeKey: QueryScope, rangeStart: string, rangeEnd: string) =>
  base.sub(scopeKey, "receivables-ar", dataset, rangeStart, rangeEnd);

const receivablesArKeys = {
  invoiceAging: arKey("invoice-aging"),
  invoicedVsCollected: arKey("invoiced-vs-collected"),
  upcoming: arKey("upcoming"),
  otherDeposits: arKey("other-deposits"),
};

function useArRangeQuery(period: AnalyticsPeriod) {
  const scopeKey = useScopeKey();
  const { rangeStart, rangeEnd } = getAnalyticsRange(period);
  const filters: ArRangeFilters = { start_date: rangeStart, end_date: rangeEnd };
  return {
    scopeKey,
    rangeStart,
    rangeEnd,
    filters,
    enabled: Boolean(scopeKey),
  };
}

export function useArInvoiceAgingQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, filters, enabled } = useArRangeQuery(period);
  return useQuery({
    queryKey: receivablesArKeys.invoiceAging(scopeKey, rangeStart, rangeEnd),
    queryFn: () => getArInvoiceAging(filters),
    enabled,
  });
}

export function useArInvoicedVsCollectedQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, filters, enabled } = useArRangeQuery(period);
  return useQuery({
    queryKey: receivablesArKeys.invoicedVsCollected(scopeKey, rangeStart, rangeEnd),
    queryFn: () => getArInvoicedVsCollected(filters),
    enabled,
  });
}

export function useArInvoicesUpcomingQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, filters, enabled } = useArRangeQuery(period);
  return useQuery({
    queryKey: receivablesArKeys.upcoming(scopeKey, rangeStart, rangeEnd),
    queryFn: () => getArInvoicesUpcoming(filters),
    enabled,
  });
}

export function useOtherDepositsQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, filters, enabled } = useArRangeQuery(period);
  return useQuery({
    queryKey: receivablesArKeys.otherDeposits(scopeKey, rangeStart, rangeEnd),
    queryFn: () => getOtherDeposits(filters),
    enabled,
  });
}
