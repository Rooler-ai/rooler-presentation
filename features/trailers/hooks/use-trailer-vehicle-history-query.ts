"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { trailersListTrailerVehicleHistory } from "@/shared/api/generated/trailers/trailers";

import { trailersKeys } from "../api/query-keys";

export type TrailerVehicleHistoryParams = {
  /** Serialized querykit envelope, if the caller needs to narrow the episodes. */
  filters?: string;
  /** Defaults to newest episode first. */
  sort?: string;
  limit?: number;
};

/**
 * A trailer's assignment episodes (pickup → drop-off) across every driver who
 * has run it, newest first. `GET /trailers/{uuid}/vehicle-history` — the twin of
 * `useTruckVehicleHistoryQuery`, on the trailer seat of the same
 * `VehicleAssignmentRead` (exactly one of `truck` / `trailer` is set).
 */
export function useTrailerVehicleHistoryQuery(
  trailerUuid: string | null | undefined,
  params: TrailerVehicleHistoryParams = {},
  options: { enabled?: boolean } = {},
) {
  const scopeKey = useScopeKey();
  const { filters, sort = "pickup_date:desc", limit = 20 } = params;

  const query = useQuery({
    queryKey: trailersKeys.vehicleHistory(scopeKey, trailerUuid ?? "", { filters, sort, limit }),
    queryFn: () => trailersListTrailerVehicleHistory(trailerUuid!, { filters, sort, limit }),
    enabled: Boolean(scopeKey && trailerUuid) && options.enabled !== false,
  });

  return { ...query, rows: query.data?.items ?? [], total: query.data?.meta?.total ?? 0 };
}
