import type { AssetTypeRead } from "@/shared/api/generated/models";

import { unassignedCount, type InventoryTypeSummary } from "./summary";

/** One row of the landing table (Figma 6611:146296): a type and its figures. */
export interface InventoryTypeRow {
  uuid: string;
  name: string;
  /** Every asset of the type ("item" in the frame). */
  total: number;
  /** Out on a unit ("Assigned"). */
  inUse: number;
  /** Everything else ("No assigned"). */
  unassigned: number;
  /** Sum of the assets' amounts, USD. */
  value: number;
}

/**
 * Every active type — with zeros when it holds nothing yet, so a new type has
 * a row to add into — plus any type the assets still name (a retired type
 * with assets left), in name order.
 */
export const buildInventoryTypeRows = (
  summaries: readonly InventoryTypeSummary[],
  assetTypes: readonly AssetTypeRead[],
): InventoryTypeRow[] => {
  const byUuid = new Map(summaries.map((summary) => [summary.assetType.uuid, summary]));
  const rows = new Map<string, InventoryTypeRow>();
  for (const type of assetTypes) {
    const summary = byUuid.get(type.uuid);
    rows.set(type.uuid, {
      uuid: type.uuid,
      name: type.name,
      total: summary?.total ?? 0,
      inUse: summary?.inUse ?? 0,
      unassigned: summary ? unassignedCount(summary) : 0,
      value: summary?.value ?? 0,
    });
  }
  for (const summary of summaries) {
    if (rows.has(summary.assetType.uuid)) continue;
    rows.set(summary.assetType.uuid, {
      uuid: summary.assetType.uuid,
      name: summary.assetType.name,
      total: summary.total,
      inUse: summary.inUse,
      unassigned: unassignedCount(summary),
      value: summary.value,
    });
  }
  return [...rows.values()].sort((a, b) =>
    a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
  );
};

/** The toolbar search, on the type's name, case aside. */
export const filterInventoryTypeRows = (
  rows: readonly InventoryTypeRow[],
  search: string,
): InventoryTypeRow[] => {
  const needle = search.trim().toLowerCase();
  if (!needle) return [...rows];
  return rows.filter((row) => row.name.toLowerCase().includes(needle));
};
