import { useQuery } from "@tanstack/react-query";

import { trucksGetTruckOverview } from "@/shared/api/generated/trucks/trucks";

import { trucksKeys } from "../api/query-keys";
import { useScopeKey } from "@/shared/tenancy";

/**
 * The truck page's overview (`GET /trucks/{uuid}/overview`, spec §35): the
 * header subline, the inspection banner, the tab badges and the Main tab's
 * compliance / maintenance / drivers / documents cards in one read. It needs
 * only `truck:read` — a section behind another permission comes back empty
 * instead of a 403. Keyed under `trucksKeys.all`, so every truck mutation
 * refreshes it.
 */
export function useTruckOverviewQuery(truckUuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: trucksKeys.overview(scopeKey, truckUuid ?? ""),
    queryFn: () => trucksGetTruckOverview(truckUuid!),
    enabled: Boolean(scopeKey && truckUuid),
  });
}
