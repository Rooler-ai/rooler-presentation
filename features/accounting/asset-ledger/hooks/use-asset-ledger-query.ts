"use client";

import { useScopeKey } from "@/shared/tenancy";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import type { AssetTotals } from "@/shared/api/generated/models";

import { assetLedgerApi } from "../api/asset-ledger";
import { assetLedgerKeys } from "../api/query-keys";
import { mapAssetToRow, type AssetKind } from "../model/asset";

export interface AssetLedgerQueryParams {
  kind?: AssetKind;
  search?: string;
  financedOnly?: boolean;
  overdueOnly?: boolean;
}

const PAGE_SIZE = 50;

/**
 * `/accounting/assets` — not a querykit endpoint (no `/query-config`), so this
 * is a hand-written `useInfiniteListQuery` rather than the usual query-config
 * hook. `totals` covers the whole filtered set and is repeated on every page,
 * so reading it off page 1 is correct even once the user has scrolled on.
 */
export function useInfiniteAssetLedgerQuery(params: AssetLedgerQueryParams = {}) {
  const scopeKey = useScopeKey();
  const { kind, search, financedOnly, overdueOnly } = params;

  const query = useInfiniteListQuery({
    queryKey: assetLedgerKeys.list(scopeKey, params),
    queryFn: (page) =>
      assetLedgerApi.list({
        kind,
        search: search || undefined,
        financed_only: financedOnly || undefined,
        overdue_only: overdueOnly || undefined,
        page,
        limit: PAGE_SIZE,
      }),
    mapPage: (page) => page.items.map(mapAssetToRow),
    cutoff: "total",
    enabled: Boolean(scopeKey),
  });

  const totals: AssetTotals | undefined = query.data?.pages[0]?.totals;

  return { ...query, totals };
}
