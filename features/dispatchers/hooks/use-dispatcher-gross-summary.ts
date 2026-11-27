"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { dispatcherGrossApi } from "../api/dispatcher-gross";
import { dispatcherGrossKeys } from "../api/query-keys";
import type { DispatcherPeriod } from "../model/period";
import { EMPTY_GROSS_SUMMARY, toGrossSummary } from "../model/summary";

/**
 * The strip's figures for one dispatcher and one month — one request
 * (`GET /dispatchers/{uuid}/summary`, BAC-429); `summary` is all-null while
 * it loads or fails, so the cards can render their `--`.
 */
export function useDispatcherGrossSummary(dispatcherUuid: string, period: DispatcherPeriod) {
  const scopeKey = useScopeKey();
  const query = useQuery({
    queryKey: dispatcherGrossKeys.summary(scopeKey, dispatcherUuid, [period.start, period.end]),
    queryFn: () =>
      dispatcherGrossApi.getSummary({ dispatcherUuid, start: period.start, end: period.end }),
    select: toGrossSummary,
    enabled: Boolean(scopeKey && dispatcherUuid),
  });

  return {
    isLoading: query.isLoading,
    isError: query.isError,
    summary: query.data ?? EMPTY_GROSS_SUMMARY,
  };
}
