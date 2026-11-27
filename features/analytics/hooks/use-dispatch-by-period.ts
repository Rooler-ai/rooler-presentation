import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { getDispatcherByPeriodPivot } from "../api/dispatch-by-period";
import type { AnalyticsPeriod } from "../model/types";
import { getAnalyticsRange } from "./use-analytics";
import { widenTrendRange } from "./use-overview-trends";

export function useDispatcherByPeriodQuery(period: AnalyticsPeriod) {
  const scopeKey = useScopeKey();
  // Period-bucketed like the Overview trends — widen a short window so the
  // pivot has columns to compare, the card titles the effective range.
  const { rangeStart, rangeEnd } = widenTrendRange(getAnalyticsRange(period));
  return useQuery({
    queryKey: ["analytics", scopeKey ?? "none", "dispatcher-by-period", rangeStart, rangeEnd],
    queryFn: () => getDispatcherByPeriodPivot({ rangeStart, rangeEnd }),
    enabled: Boolean(scopeKey),
  });
}
