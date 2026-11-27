"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { fleetIssuesApi } from "../api/requests";
import { fleetIssuesKeys } from "../api/query-keys";
import { sortShopSearchesNewestFirst } from "../lib/shop-search";
import type { ShopSearchCreate, ShopSearchRead } from "../model/shop-types";

/**
 * Every shop endpoint answers with the FULL updated search row, so mutations
 * fold that response straight into the cached history instead of leaving the UI
 * blank until a refetch lands.
 *
 * Selecting does NOT clear `selected_place` on older rows — searches are
 * immutable once run, so an issue really can carry a selection on several of
 * them. That is why the chosen shop is defined as the most recent search
 * holding one (see `latestSelectedShopSearch`), never "the one that has one".
 */
function useShopSearchesCache(issueUuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const queryKey = fleetIssuesKeys.shopSearches(scopeKey, issueUuid);

  return (search: ShopSearchRead) => {
    queryClient.setQueryData<ShopSearchRead[]>(queryKey, (previous) => {
      const rest = (previous ?? []).filter((row) => row.uuid !== search.uuid);
      // A brand-new search lands at the head; an annotated one replaces itself.
      return sortShopSearchesNewestFirst([search, ...rest]);
    });
    queryClient.invalidateQueries({ queryKey });
  };
}

/**
 * Full search history for one issue, newest first. The API already returns it in
 * that order — the `select` sort is defensive so the list, the history rail and
 * `latestSelectedShopSearch` can never disagree about which search is current.
 */
export function useIssueShopSearchesQuery(issueUuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: fleetIssuesKeys.shopSearches(scopeKey, issueUuid ?? ""),
    queryFn: () => fleetIssuesApi.listShopSearches(issueUuid!),
    select: sortShopSearchesNewestFirst,
    enabled: Boolean(scopeKey && issueUuid),
  });
}

/**
 * Runs a Google Places search around the issue's pin. Each call creates a NEW
 * search row — searches are immutable history, never edited — and the created
 * row is what the caller should render results from.
 *
 * Fails with 400 when the issue has no latitude/longitude, and with a different
 * 400 when the deployment has no Google key; `lib/shop-search` has the two
 * predicates that tell them apart.
 */
export function useSearchIssueShopsMutation(issueUuid: string) {
  const applySearch = useShopSearchesCache(issueUuid);

  return useMutation({
    mutationFn: (data: ShopSearchCreate) => fleetIssuesApi.searchShops(issueUuid, data),
    onSuccess: applySearch,
  });
}

export type ViewIssueShopVariables = {
  /**
   * The search the place came from — NOT whichever search is on screen. A
   * place_id outside this search's own results is rejected 400.
   */
  searchUuid: string;
  placeId: string;
};

/** Records that a result was opened ("what was visited"). */
export function useViewIssueShopMutation(issueUuid: string) {
  const applySearch = useShopSearchesCache(issueUuid);

  return useMutation({
    mutationFn: ({ searchUuid, placeId }: ViewIssueShopVariables) =>
      fleetIssuesApi.viewShop(issueUuid, searchUuid, { place_id: placeId }),
    onSuccess: applySearch,
  });
}

export type SelectIssueShopVariables = {
  /** The search the place came from — a foreign place_id is a 400. */
  searchUuid: string;
  placeId: string;
  /**
   * 2-dp decimal STRING (e.g. "450.00") or null — typed by a human after
   * phoning the shop, since Google Places carries no pricing. Pass the string
   * through untouched; a float that has been through `toFixed` arithmetic is
   * how rounding drift gets into the quote.
   *
   * Select REPLACES the quote wholesale — an omitted field is stored as null,
   * not "kept" — which is why both quote fields are required here rather than
   * optional.
   */
  quotedPrice: string | null;
  quotedFor: string | null;
};

/**
 * Picks the shop for this issue. Also marks the place viewed, and supersedes any
 * previous selection on this issue.
 *
 * Note for future readers: selecting does NOT create or populate a Work Order —
 * the backend does not do that yet, so nothing in the UI may imply it does.
 */
export function useSelectIssueShopMutation(issueUuid: string) {
  const applySearch = useShopSearchesCache(issueUuid);

  return useMutation({
    mutationFn: ({ searchUuid, placeId, quotedPrice, quotedFor }: SelectIssueShopVariables) =>
      fleetIssuesApi.selectShop(issueUuid, searchUuid, {
        place_id: placeId,
        // Always the full set — see SelectIssueShopVariables.
        quoted_price: quotedPrice,
        quoted_for: quotedFor,
      }),
    onSuccess: applySearch,
  });
}
