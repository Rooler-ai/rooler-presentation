import { useQuery } from "@tanstack/react-query";

import { fleetInsuranceTruckInsuranceCoverages } from "@/shared/api/generated/fleet-insurance/fleet-insurance";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { trucksKeys } from "../api/query-keys";
import { useScopeKey } from "@/shared/tenancy";

/**
 * The truck on each of the company's coverages (`fleet_insurance:read`):
 * listed / pending / waiting / not listed / all owned / removed, the schedule
 * it was found on and its open insurer notice. Keyed under `trucksKeys.all`,
 * so every truck write refreshes it. Off without the permission — the
 * Insurance card and the compliance row's "Open" both read it (one request).
 */
export function useTruckInsuranceCoveragesQuery(truckUuid: string) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.FLEET_INSURANCE_READ);
  return useQuery({
    queryKey: trucksKeys.sub(scopeKey, "insurance-coverages", truckUuid),
    queryFn: () => fleetInsuranceTruckInsuranceCoverages(truckUuid),
    enabled: Boolean(scopeKey && truckUuid) && canRead,
  });
}
