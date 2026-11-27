import { capitalize } from "@/shared/lib/format";

/**
 * An asset's status as the backend writes it (`InventoryAssetRead.status`,
 * the inventory API of 2026-11-09): on a shelf at a warehouse, out on a truck
 * or trailer, at the shop, or closed (lost / scrapped). Only the actions move
 * it — assign, return, move, set status; PATCH never does.
 */
export const INVENTORY_ASSET_STATUSES = ["in_stock", "in_use", "in_repair", "retired"] as const;

export type InventoryAssetStatus = (typeof INVENTORY_ASSET_STATUSES)[number];

export const isInventoryAssetStatus = (
  value: string | null | undefined,
): value is InventoryAssetStatus =>
  (INVENTORY_ASSET_STATUSES as readonly string[]).includes(value ?? "");

/** A read-only status pill: its label and its colour (a design token, never a hex). */
export interface InventoryStatusPresentation {
  label: string;
  color: string;
}

const NEUTRAL = "var(--label-tertiary)";

export const INVENTORY_ASSET_STATUS_PRESENTATION: Record<
  InventoryAssetStatus,
  InventoryStatusPresentation
> = {
  in_stock: { label: "In stock", color: "var(--primary)" },
  in_use: { label: "In use", color: "var(--accent-green)" },
  in_repair: { label: "In repair", color: "var(--accent-orange)" },
  retired: { label: "Retired", color: NEUTRAL },
};

/** "something_new" → "Something new": a status this build doesn't know still reads. */
const humanize = (status: string): string => {
  const words = status.replace(/[_-]+/g, " ").trim();
  return words ? capitalize(words) : "—";
};

export const inventoryAssetStatusPresentation = (status: string): InventoryStatusPresentation =>
  isInventoryAssetStatus(status)
    ? INVENTORY_ASSET_STATUS_PRESENTATION[status]
    : { label: humanize(status), color: NEUTRAL };

/**
 * The type page's tabs (Figma 6614:147220 / 6615:148907): **Assigned** = out on
 * a unit (`in_use`); **No assigned** = everything else — in stock, at the shop,
 * retired — the status pill in the row saying which.
 */
export const INVENTORY_TABS = [
  { value: "assigned", label: "Assigned" },
  { value: "unassigned", label: "No assigned" },
] as const;

export type InventoryTabValue = (typeof INVENTORY_TABS)[number]["value"];

export const INVENTORY_TAB_VALUES = INVENTORY_TABS.map(
  (tab) => tab.value,
) as readonly InventoryTabValue[];

/** What "No assigned" lists when the config has no `$ne`: the known off-unit statuses. */
export const UNASSIGNED_STATUSES: readonly InventoryAssetStatus[] = [
  "in_stock",
  "in_repair",
  "retired",
];

/**
 * The row's labelled action (Figma: one pill after ✎ / 🗑), by the backend's
 * state machine rather than by the tab: out → **Return** (and **Move** to
 * another unit); in stock → **Assign**; off a unit in any state → **Set status**
 * (in stock / in repair / retired). The frame's "Return" on the No-assigned
 * tab is not offered: the backend answers 409 for an asset that isn't out.
 */
export type InventoryAssetAction = "assign" | "move" | "return" | "set_status";

export const inventoryAssetActions = (status: string): readonly InventoryAssetAction[] => {
  if (status === "in_use") return ["return", "move"];
  if (status === "in_stock") return ["assign", "set_status"];
  return ["set_status"];
};

/** The statuses `POST …/status` accepts by hand (never `in_use` — that is an assign). */
export const SETTABLE_STATUSES: readonly InventoryAssetStatus[] = [
  "in_stock",
  "in_repair",
  "retired",
];
