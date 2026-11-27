"use client";

import { useQuery } from "@tanstack/react-query";

import { vehicleOwnershipFinanceListFinancePaymentsRoute } from "@/shared/api/generated/vehicle-ownership-finance/vehicle-ownership-finance";
import { useScopeKey } from "@/shared/tenancy";

import { vehicleFinanceScheduleKeys } from "../model/keys";

/**
 * The full payment schedule for a vehicle's finance agreement, returned whole
 * (not paginated — "payment 7 of 48" isn't a fact a page boundary can split).
 *
 * `financeUuid` is `undefined` while the vehicle's finance record is still
 * loading and `null` once it has resolved to "not financed" — either way the
 * query stays disabled, so a schedule never renders against last vehicle's
 * finance uuid.
 */
export function useFinanceScheduleQuery(financeUuid: string | null | undefined) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: vehicleFinanceScheduleKeys.schedule(scopeKey, financeUuid ?? ""),
    queryFn: () => vehicleOwnershipFinanceListFinancePaymentsRoute(financeUuid!),
    enabled: Boolean(scopeKey) && Boolean(financeUuid),
  });
}
