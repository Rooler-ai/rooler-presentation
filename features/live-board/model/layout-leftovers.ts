import type { TableLayoutConfig } from "@/shared/stores";

/** The Merged Board's week column — it never belonged to the plain board. */
const WEEK_COLUMN_ID = "week";

/**
 * Whether the plain Live Board's stored layout is a leftover of the builds
 * that ran the Merged Board under the plain board's settings key (before it
 * became a mode of its own, 2026-10-12). Those could store what the plain
 * board never allows — the Chat / Email rail hidden (the plain board offers
 * no way to hide it, so no way to bring it back either) or the week column in
 * the order — leaving columns missing for good.
 */
export function hasMergedBoardLeftovers(
  config: Pick<TableLayoutConfig, "columnVisibility" | "columnOrder" | "unpinnedOrderMemorized">,
  railIds: readonly string[],
): boolean {
  const visibility = config.columnVisibility ?? {};
  return (
    railIds.some((id) => visibility[id] === false) ||
    WEEK_COLUMN_ID in visibility ||
    (config.columnOrder ?? []).includes(WEEK_COLUMN_ID) ||
    (config.unpinnedOrderMemorized ?? []).includes(WEEK_COLUMN_ID)
  );
}

/** What clears such a leftover: the column visibility and order — widths stay. */
export const MERGED_BOARD_LEFTOVERS_RESET: Partial<TableLayoutConfig> = {
  columnVisibility: {},
  columnOrder: [],
  unpinnedOrderMemorized: undefined,
};
