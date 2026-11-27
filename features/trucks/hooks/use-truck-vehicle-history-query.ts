"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { trucksListTruckVehicleHistory } from "@/shared/api/generated/trucks/trucks";

import { trucksKeys } from "../api/query-keys";

export type TruckVehicleHistoryParams = {
  /** Serialized querykit envelope, if the caller needs to narrow the episodes. */
  filters?: string;
  /** Defaults to newest episode first. */
  sort?: string;
  limit?: number;
};

/**
 * A truck's assignment episodes (pickup → drop-off) across every driver who has
 * run it, newest first. `GET /trucks/{uuid}/vehicle-history`.
 *
 * The mirror of `useDriverVehicleHistoryQuery`: there the episode names the
 * vehicle, here it names the driver — the path already implies the truck, so
 * `truck` on each item just repeats it.
 */
export function useTruckVehicleHistoryQuery(
  truckUuid: string | null | undefined,
  params: TruckVehicleHistoryParams = {},
  options: { enabled?: boolean } = {},
) {
  const scopeKey = useScopeKey();
  const { filters, sort = "pickup_date:desc", limit = 20 } = params;

  const query = useQuery({
    queryKey: trucksKeys.vehicleHistory(scopeKey, truckUuid ?? "", { filters, sort, limit }),
    queryFn: () => trucksListTruckVehicleHistory(truckUuid!, { filters, sort, limit }),
    enabled: Boolean(scopeKey && truckUuid) && options.enabled !== false,
  });

  return { ...query, rows: query.data?.items ?? [], total: query.data?.meta?.total ?? 0 };
}
