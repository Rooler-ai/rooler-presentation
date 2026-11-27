import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";
import {
  getReserveByDispatcher,
  getReserveByDriver,
  getReserveDaily,
} from "../api/reserve-analytics";
import type { AnalyticsPeriod, AnalyticsRangeParams } from "../model/types";
import { getAnalyticsRange } from "./use-analytics";

/**
 * Reserve-tab keys live under the same `["analytics", scopeKey, …]` prefix
 * as `analyticsKeys` so slice-wide invalidation still catches them; the
 * factory stays local because `api/query-keys.ts` belongs to the shared core.
 */
const base = createQueryKeys("analytics");
const reserveKey =
  (dataset: string) => (scopeKey: QueryScope, rangeStart: string, rangeEnd: string) =>
    base.sub(scopeKey, "reserve", dataset, rangeStart, rangeEnd);

const reserveKeys = {
  daily: reserveKey("daily"),
  byDriver: reserveKey("by-driver"),
  byDispatcher: reserveKey("by-dispatcher"),
};

function useReservePeriodQuery(period: AnalyticsPeriod) {
  const scopeKey = useScopeKey();
  const { rangeStart, rangeEnd } = getAnalyticsRange(period);
  const params: AnalyticsRangeParams = {
    rangeStart,
    rangeEnd,
  };
  return {
    scopeKey,
    rangeStart,
    rangeEnd,
    params,
    enabled: Boolean(scopeKey),
  };
}

export function useReserveDailyQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, params, enabled } = useReservePeriodQuery(period);
  return useQuery({
    queryKey: reserveKeys.daily(scopeKey, rangeStart, rangeEnd),
    queryFn: () => getReserveDaily(params),
    enabled,
  });
}

export function useReserveByDriverQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, params, enabled } = useReservePeriodQuery(period);
  return useQuery({
    queryKey: reserveKeys.byDriver(scopeKey, rangeStart, rangeEnd),
    queryFn: () => getReserveByDriver(params),
    enabled,
  });
}

export function useReserveByDispatcherQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, params, enabled } = useReservePeriodQuery(period);
  return useQuery({
    queryKey: reserveKeys.byDispatcher(scopeKey, rangeStart, rangeEnd),
    queryFn: () => getReserveByDispatcher(params),
    enabled,
  });
}
