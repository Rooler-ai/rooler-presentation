"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrOffboardingApi } from "../api/requests";
import { hrOffboardingKeys } from "../api/query-keys";

/**
 * The driver's latest completed separation in the organization, `null` when
 * there is none. `needs_override` says a re-hire needs a written reason.
 */
export function useDriverLastSeparationQuery(driverUuid: string, enabled = true) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: hrOffboardingKeys.sub(scopeKey, "last-separation", driverUuid),
    queryFn: () => hrOffboardingApi.lastSeparation(driverUuid),
    enabled: Boolean(scopeKey) && Boolean(driverUuid) && enabled,
  });
}
