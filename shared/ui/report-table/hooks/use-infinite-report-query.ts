"use client";

import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import type { QueryScope } from "@/shared/api/create-query-keys";
import { useScopeKey } from "@/shared/tenancy";

/** Rows a report asks for per page. */
export const REPORT_PAGE_SIZE = 50;

/** What a report list endpoint is asked for. */
export interface ReportPageParams {
  /** The panel filters, serialized (`rulesToFiltersParam`). */
  filters?: string;
  page: number;
  limit: number;
}

/** One page of the unified `{ items, meta }` envelope. */
export interface ReportPage<TRow> {
  items?: TRow[] | null;
}

/** The slice's own key factory (`createQueryKeys("reports-…")`). */
export interface ReportQueryKeys {
  list: (scopeKey: QueryScope, params: unknown) => readonly unknown[];
}

export interface UseInfiniteReportQueryOptions<TRow> {
  queryKeys: ReportQueryKeys;
  /** The generated list endpoint, e.g. `reportsGetTripsReport`. */
  fetchPage: (params: ReportPageParams) => Promise<ReportPage<TRow>>;
  filters?: string;
}

/**
 * Infinite list of one report over the unified `{ items, meta }` envelope:
 * pages of `REPORT_PAGE_SIZE`, another page while `page * limit < total`,
 * keyed on the page's scope and the filters.
 */
export function useInfiniteReportQuery<TRow>({
  queryKeys,
  fetchPage,
  filters,
}: UseInfiniteReportQueryOptions<TRow>) {
  const scopeKey = useScopeKey();

  return useInfiniteListQuery<ReportPage<TRow>, TRow>({
    queryKey: queryKeys.list(scopeKey, { filters, limit: REPORT_PAGE_SIZE }),
    queryFn: (page) => fetchPage({ filters, page, limit: REPORT_PAGE_SIZE }),
    cutoff: "total",
    enabled: Boolean(scopeKey),
  });
}
