import { UNASSIGNED_STATUSES, type InventoryTabValue } from "./status";

/**
 * The querykit `filters` JSON a tab pins on top of the toolbar's own: Assigned
 * = `status = in_use`; No assigned = `status ≠ in_use`, or the known off-unit
 * statuses when the endpoint's query-config has no `$ne`. `null` when the
 * config supports neither — the table then holds the request rather than
 * list every asset under a tab that says otherwise (the truck-scope rule).
 */
export const inventoryTabFilterJson = (
  tab: InventoryTabValue,
  supports: (field: string, op: string) => boolean,
): string | null => {
  if (tab === "assigned") {
    return supports("status", "$eq") ? JSON.stringify({ status: { $eq: "in_use" } }) : null;
  }
  if (supports("status", "$ne")) return JSON.stringify({ status: { $ne: "in_use" } });
  if (supports("status", "$in")) {
    return JSON.stringify({ status: { $in: [...UNASSIGNED_STATUSES] } });
  }
  return null;
};
