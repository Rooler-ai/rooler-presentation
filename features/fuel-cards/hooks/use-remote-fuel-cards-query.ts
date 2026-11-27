"use client";

import { useScopeKey, useSingleCompanyId } from "@/shared/tenancy";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import { fuelCardsRemote } from "@/shared/api/generated/fuel-cards/fuel-cards";
import type { FuelCardNetwork } from "@/shared/api/generated/models";

import { fuelCardKeys } from "../api/query-keys";

const REMOTE_PAGE_LIMIT = 50;

/**
 * The provider's own roster for a network, with a proposed driver match per
 * row — nothing is written by this call. Gate `enabled` on the picker actually
 * being open; the provider call isn't worth firing on every network change.
 * Paginated on the backend (`page`/`limit`), so this is infinite, not a
 * single fetch — a roster can run into the hundreds of cards.
 *
 * Whose ACCOUNT is read: under one selected company its own connection (else
 * the organization's), under several / all the organization's. The request
 * names the company explicitly rather than leaning on the header default, and
 * the scope key in the cache key keeps two accounts' rosters apart.
 */
export function useRemoteFuelCardsQuery(network: FuelCardNetwork, enabled: boolean) {
  const scopeKey = useScopeKey();
  const companyUuid = useSingleCompanyId();
  return useInfiniteListQuery({
    queryKey: fuelCardKeys.remote(scopeKey, network),
    queryFn: (page) =>
      fuelCardsRemote({
        provider: network,
        page,
        limit: REMOTE_PAGE_LIMIT,
        ...(companyUuid ? { company_uuid: companyUuid } : {}),
      }),
    enabled,
  });
}
