import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { getShipmentPipeline, getShipmentPipelineWindow } from "../api/shipment-pipeline";

/**
 * Scheduled pickups/dropoffs for the next 14 days. No `period` input on
 * purpose — this is the one forward-looking dataset, its window is anchored
 * to today (see `getShipmentPipelineWindow`). Same conventions as
 * `use-analytics.ts`: scopeKey gates the fetch, both window ends key the
 * cache, staleTime stays on the query-client default.
 */
export function useShipmentPipelineQuery() {
  const scopeKey = useScopeKey();
  const { rangeStart, rangeEnd } = getShipmentPipelineWindow();
  return useQuery({
    queryKey: ["analytics", "shipment-pipeline", scopeKey, rangeStart, rangeEnd],
    queryFn: () => getShipmentPipeline({ rangeStart, rangeEnd }),
    enabled: Boolean(scopeKey),
  });
}
