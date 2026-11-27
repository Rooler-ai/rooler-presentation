import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { vehicleOwnershipFinanceGetTruckFinance } from "@/shared/api/generated/vehicle-ownership-finance/vehicle-ownership-finance";

import { trucksKeys } from "../api/query-keys";

/**
 * How the truck is being paid for — loan / lease / rental terms behind the
 * Finances tab's summary card. Resolves to `null` when no finance record
 * exists, which *is* the "not financed" state (there is no `none` type).
 */
export function useTruckFinanceQuery(truckUuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: [...trucksKeys.detail(scopeKey, truckUuid ?? ""), "finance"],
    queryFn: () => vehicleOwnershipFinanceGetTruckFinance(truckUuid!),
    enabled: Boolean(scopeKey && truckUuid),
  });
}
