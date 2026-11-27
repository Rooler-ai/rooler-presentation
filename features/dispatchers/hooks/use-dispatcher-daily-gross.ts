"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { dispatcherGrossApi } from "../api/dispatcher-gross";
import { dispatcherGrossKeys } from "../api/query-keys";
import { toDailyPoints } from "../model/daily";
import type { DispatcherPeriod } from "../model/period";

/** The Gross & Net chart's points for one dispatcher and one month (`GET /dispatchers/{uuid}/daily-gross`). */
export function useDispatcherDailyGross(dispatcherUuid: string, period: DispatcherPeriod) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: dispatcherGrossKeys.daily(scopeKey, dispatcherUuid, [period.start, period.end]),
    queryFn: () =>
      dispatcherGrossApi.getDailyGross({ dispatcherUuid, start: period.start, end: period.end }),
    select: (rows) => toDailyPoints(rows),
    enabled: Boolean(scopeKey && dispatcherUuid),
  });
}
