"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { driversListDriverVehicleHistory } from "@/shared/api/generated/drivers/drivers";

import { driversKeys } from "../api/query-keys";

export type DriverVehicleHistoryParams = {
  /** Serialized querykit envelope, if the caller needs to narrow the episodes. */
  filters?: string;
  /** Defaults to newest episode first. */
  sort?: string;
  limit?: number;
};

/**
 * A driver's assignment episodes (pickup → drop-off) across every vehicle they
 * have been on, newest first. `GET /drivers/{uuid}/vehicle-history`.
 *
 * Each item names its own vehicle — exactly one of `truck` / `trailer` is set,
 * since the path no longer implies one (BAC-296).
 */
export function useDriverVehicleHistoryQuery(
  driverUuid: string | null | undefined,
  params: DriverVehicleHistoryParams = {},
  options: { enabled?: boolean } = {},
) {
  const scopeKey = useScopeKey();
  const { filters, sort = "pickup_date:desc", limit = 20 } = params;

  const query = useQuery({
    queryKey: driversKeys.vehicleHistory(scopeKey, driverUuid ?? "", {
      filters,
      sort,
      limit,
    }),
    queryFn: () => driversListDriverVehicleHistory(driverUuid!, { filters, sort, limit }),
    enabled: Boolean(scopeKey && driverUuid) && options.enabled !== false,
  });

  return { ...query, rows: query.data?.items ?? [], total: query.data?.meta?.total ?? 0 };
}
