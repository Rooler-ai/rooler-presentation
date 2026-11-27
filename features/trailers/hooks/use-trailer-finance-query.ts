import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  vehicleOwnershipFinanceGetTrailerFinance,
  vehicleOwnershipFinanceGetTrailerOwnership,
} from "@/shared/api/generated/vehicle-ownership-finance/vehicle-ownership-finance";

import { trailersKeys } from "../api/query-keys";

/**
 * Who holds title to the trailer, as its own call. `TrailerRead.ownership` now
 * carries the same record for the list column and the Main tab's card, so
 * prefer that where a trailer is already loaded — this stays for the Finances
 * tab, which mounts against a uuid and never holds the read model. Resolves to
 * `null` when no record has been entered.
 */
export function useTrailerOwnershipQuery(trailerUuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: [...trailersKeys.detail(scopeKey, trailerUuid ?? ""), "ownership"],
    queryFn: () => vehicleOwnershipFinanceGetTrailerOwnership(trailerUuid!),
    enabled: Boolean(scopeKey && trailerUuid),
  });
}

/**
 * How the trailer is being paid for — loan / lease / rental terms behind the
 * Finances tab's summary card. Resolves to `null` when no finance record
 * exists, which *is* the "not financed" state (there is no `none` type).
 */
export function useTrailerFinanceQuery(trailerUuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: [...trailersKeys.detail(scopeKey, trailerUuid ?? ""), "finance"],
    queryFn: () => vehicleOwnershipFinanceGetTrailerFinance(trailerUuid!),
    enabled: Boolean(scopeKey && trailerUuid),
  });
}
