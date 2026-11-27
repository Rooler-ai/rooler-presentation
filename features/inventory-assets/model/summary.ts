import type { InventoryTypeSummaryItem, AssetTypeRef } from "@/shared/api/generated/models";

/**
 * The per-type figures the landing table (Figma 6611:146296: Type · item ·
 * Assigned · No assigned · Value), the type page's cards and the driver tab's
 * value on file draw — `GET /inventory-assets/summary` (BAC-521), one item per
 * type under the list's filters and search.
 */
export interface InventoryTypeSummary {
  assetType: AssetTypeRef;
  /** Every asset of the type, whatever its status. */
  total: number;
  /** Out on a truck or trailer (`in_use`) — the Assigned tab. */
  inUse: number;
  /** On a shelf (`in_stock`). */
  inStock: number;
  inRepair: number;
  retired: number;
  /** Sum of `amount` in USD. */
  value: number;
}

/** `"1250.00"` → 1250; an unreadable decimal counts as nothing. */
export const decimalToNumber = (value: string | null | undefined): number => {
  if (value === null || value === undefined || value === "") return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

/** One summary item as the pages read it. */
export const fromSummaryItem = (item: InventoryTypeSummaryItem): InventoryTypeSummary => ({
  assetType: item.asset_type,
  total: item.total,
  inUse: item.in_use,
  inStock: item.in_stock,
  inRepair: item.in_repair,
  retired: item.retired,
  value: decimalToNumber(item.value),
});

/** "No assigned" on the landing: everything that is not out on a unit. */
export const unassignedCount = (summary: InventoryTypeSummary): number =>
  summary.total - summary.inUse;

export const summaryForType = (
  summaries: readonly InventoryTypeSummary[],
  assetTypeUuid: string,
): InventoryTypeSummary | null =>
  summaries.find((summary) => summary.assetType.uuid === assetTypeUuid) ?? null;
