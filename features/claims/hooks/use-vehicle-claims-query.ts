import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { fetchAllPages, MAX_PAGE_LIMIT } from "@/shared/api/pagination";
import { claimsClaimsQueryConfig } from "@/shared/api/generated/claims/claims";
import { supportsFilter, useQueryConfig } from "@/shared/ui/query-filters";

import { claimsApi } from "../api/claims";
import { claimsKeys } from "../api/query-keys";
import { mapApiClaimToRow, type ClaimRow } from "../model";

/** Which vehicle seat of a claim to scope by. */
export type ClaimVehicle = "truck" | "trailer";

/** Runaway guard on the drain below — 2 000 claims is far past any tenant today. */
const CLAIMS_SCAN_MAX_PAGES = 20;

/**
 * Every claim naming this vehicle.
 *
 * Filtered server-side and drained so a vehicle detail page's Claims tab can
 * sum its KPI figures over a complete list — the same shape as
 * `useDriverClaimsQuery`, minus the two-seat union: a claim names one truck and
 * one trailer, each its own single seat. The filterable set is runtime-only, so
 * the scoping is gated on `query-config`; without it the read falls back to the
 * company list and the client-side check below still narrows it to this
 * vehicle.
 */
export const useVehicleClaimsQuery = (vehicle: ClaimVehicle, vehicleUuid: string | undefined) => {
  const scopeKey = useScopeKey();

  // Querykit path for the claim → vehicle relation.
  const filterField = `${vehicle}.uuid`;

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "claims",
    claimsClaimsQueryConfig,
  );
  const scopedByServer = Boolean(vehicleUuid) && supportsFilter(queryConfig, filterField, "$eq");

  const query = useQuery({
    // Unfiltered, the read is vehicle-agnostic, so every vehicle's tab shares
    // one cache entry and only the narrowing below differs.
    queryKey: claimsKeys.list(scopeKey, {
      _scan: `${vehicle}-claims`,
      [vehicle]: scopedByServer ? vehicleUuid : "all",
    }),
    queryFn: () =>
      fetchAllPages(
        ({ page, limit }) =>
          claimsApi
            .list({
              page,
              limit,
              sort: "created_at:desc",
              filters: scopedByServer
                ? JSON.stringify({ [filterField]: { $eq: vehicleUuid } })
                : undefined,
            })
            .then((res) => ({ items: res.items ?? [], meta: res.meta })),
        { limit: MAX_PAGE_LIMIT, maxPages: CLAIMS_SCAN_MAX_PAGES },
      ),
    // Wait for the config: firing early would drain the company list once, then
    // refetch the scoped one the moment the filterable set arrives.
    enabled: Boolean(scopeKey && vehicleUuid) && !isConfigLoading,
  });

  const rows = useMemo<ClaimRow[]>(
    () =>
      (query.data ?? [])
        .filter((claim) => claim[vehicle]?.uuid === vehicleUuid)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map(mapApiClaimToRow),
    [query.data, vehicle, vehicleUuid],
  );

  return { ...query, rows, isLoading: query.isLoading || isConfigLoading };
};

/** Every claim naming this truck. */
export const useTruckClaimsQuery = (truckUuid: string | undefined) =>
  useVehicleClaimsQuery("truck", truckUuid);

/** Every claim naming this trailer. */
export const useTrailerClaimsQuery = (trailerUuid: string | undefined) =>
  useVehicleClaimsQuery("trailer", trailerUuid);
