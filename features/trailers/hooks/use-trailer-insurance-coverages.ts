import { useQuery } from "@tanstack/react-query";

import { fleetInsuranceTrailerInsuranceCoverages } from "@/shared/api/generated/fleet-insurance/fleet-insurance";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { trailersKeys } from "../api/query-keys";
import { useScopeKey } from "@/shared/tenancy";

/**
 * The trailer on each of the company's coverages (`fleet_insurance:read`):
 * listed / pending / waiting / not listed / all owned / removed, the schedule
 * it was found on and its open insurer notice. Keyed under `trailersKeys.all`,
 * so every trailer write refreshes it. Off without the permission.
 */
export function useTrailerInsuranceCoveragesQuery(trailerUuid: string) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.FLEET_INSURANCE_READ);
  return useQuery({
    queryKey: trailersKeys.sub(scopeKey, "insurance-coverages", trailerUuid),
    queryFn: () => fleetInsuranceTrailerInsuranceCoverages(trailerUuid),
    enabled: Boolean(scopeKey && trailerUuid) && canRead,
  });
}
