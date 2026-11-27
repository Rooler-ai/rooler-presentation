import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { fetchAllPagesUnion, MAX_PAGE_LIMIT } from "@/shared/api/pagination";
import { claimsClaimsQueryConfig } from "@/shared/api/generated/claims/claims";
import { supportsFilter, useQueryConfig } from "@/shared/ui/query-filters";

import { claimsApi } from "../api/claims";
import { claimsKeys } from "../api/query-keys";
import { mapApiClaimToRow, type ClaimRow } from "../model";

/**
 * Querykit paths for the claim → driver relations. A claim seats two drivers
 * and the `filters` envelope has no `$or`, so the driver's claims are two reads
 * unioned, not one.
 *
 * The endpoint declares both in its `query-config`, but that set is runtime-only
 * and an unknown field is a 400 from the filter builder — hence the check below
 * rather than a hardcoded clause.
 */
const CLAIM_DRIVER_FILTER_FIELDS = ["first_driver.uuid", "second_driver.uuid"] as const;

/** Runaway guard on the drain below — 2 000 claims is far past any tenant today. */
const CLAIMS_SCAN_MAX_PAGES = 20;

/**
 * Every claim naming this driver as first or second driver.
 *
 * Scoped server-side: one filtered read per seat, unioned by uuid (a claim
 * naming the same driver twice appears once). Both seats must be filterable or
 * neither clause is sent — scoping by one seat alone would silently drop the
 * claims the driver rode as the other.
 *
 * The list is drained rather than paged: the Safety tab's KPI figures sum these
 * rows, and a partially-loaded list would silently under-count. That is also why
 * this is deliberately not a paged (infinite) read.
 */
export const useDriverClaimsQuery = (driverUuid: string | undefined) => {
  const scopeKey = useScopeKey();

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "claims",
    claimsClaimsQueryConfig,
  );
  const scopedByServer =
    Boolean(driverUuid) &&
    CLAIM_DRIVER_FILTER_FIELDS.every((field) => supportsFilter(queryConfig, field, "$eq"));

  const query = useQuery({
    // Unfiltered, the read is driver-agnostic, so every driver's tab shares one
    // cache entry and only the narrowing below differs.
    queryKey: claimsKeys.list(scopeKey, {
      _scan: "driver-claims",
      driver: scopedByServer ? driverUuid : "all",
    }),
    queryFn: () => {
      const read =
        (filters?: string) =>
        ({ page, limit }: { page: number; limit: number }) =>
          claimsApi
            .list({ page, limit, sort: "created_at:desc", filters })
            .then((res) => ({ items: res.items ?? [], meta: res.meta }));

      const variants = scopedByServer
        ? CLAIM_DRIVER_FILTER_FIELDS.map((field) =>
            read(JSON.stringify({ [field]: { $eq: driverUuid } })),
          )
        : [read()];

      return fetchAllPagesUnion(variants, (claim) => claim.uuid, {
        limit: MAX_PAGE_LIMIT,
        maxPages: CLAIMS_SCAN_MAX_PAGES,
      });
    },
    // Wait for the config: firing early would drain the company list once, then
    // refetch the scoped one the moment the filterable set arrives.
    enabled: Boolean(scopeKey && driverUuid) && !isConfigLoading,
  });

  // The seat check is the fallback's whole scope, and a cheap backstop when the
  // server filtered. The union interleaves two independently sorted reads, so
  // newest-first is restored here.
  const rows = useMemo<ClaimRow[]>(
    () =>
      (query.data ?? [])
        .filter(
          (claim) =>
            claim.first_driver?.uuid === driverUuid || claim.second_driver?.uuid === driverUuid,
        )
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map(mapApiClaimToRow),
    [query.data, driverUuid],
  );

  return { ...query, rows, isLoading: query.isLoading || isConfigLoading };
};
