"use client";

import { useQuery } from "@tanstack/react-query";

import { inventoryAssetsInventoryAssetsSummary } from "@/shared/api/generated/inventory-assets/inventory-assets";
import { useScopeKey } from "@/shared/tenancy";

import { inventoryAssetKeys } from "../api/query-keys";
import { decimalToNumber, fromSummaryItem, type InventoryTypeSummary } from "../model/summary";

export interface InventoryTypeSummaryParams {
  search?: string | null;
  /** The querykit `filters` JSON, as the list takes it. */
  filters?: string | null;
  enabled?: boolean;
}

export interface InventoryTypeSummaryResult {
  /** One per type that has assets under the filters; a type with none is absent. */
  summaries: InventoryTypeSummary[];
  /** Every asset under the filters. */
  total: number;
  /** Their value in USD. */
  value: number;
}

/**
 * The per-type figures — `GET /inventory-assets/summary` (BAC-521): the
 * landing's rows, the type page's cards, the driver tab's value on file.
 * Under the feature's `all` key, so every asset write refreshes it.
 */
export function useInventoryTypeSummaryQuery(params: InventoryTypeSummaryParams = {}) {
  const scopeKey = useScopeKey();
  const search = params.search ?? null;
  const filters = params.filters ?? null;
  return useQuery({
    queryKey: inventoryAssetKeys.summary(scopeKey, { search, filters }),
    queryFn: async (): Promise<InventoryTypeSummaryResult> => {
      const read = await inventoryAssetsInventoryAssetsSummary({ filters, search });
      return {
        summaries: read.items.map(fromSummaryItem),
        total: read.total,
        value: decimalToNumber(read.value),
      };
    },
    enabled: Boolean(scopeKey) && params.enabled !== false,
  });
}
