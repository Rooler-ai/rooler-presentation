import { useCallback } from "react";

import { useTableLayoutStore } from "@/shared/stores";
import type { TableLayoutConfig } from "@/shared/stores";

/**
 * The alternate-body flags a board can offer in Table Settings. Each one swaps
 * `DataGridTable`'s body for a different view while the toolbar stays put.
 * `spreadsheet` is only for a board WITHOUT a `DataGridTable` (Dispatch >
 * Calendar's "Alternative Calendar") — the grid renders its own Spreadsheet row.
 */
export type TableViewFlag = Extract<
  keyof TableLayoutConfig,
  "calendar" | "orgChart" | "spreadsheet" | "mergedBoard"
>;

const NO_FLAGS: readonly TableViewFlag[] = [];

/**
 * What switching `flag` stores: the flag itself, and — when it goes on — every
 * view it excludes off. Going off leaves the others as they are.
 */
export function viewFlagChange(
  flag: TableViewFlag,
  next: boolean,
  exclusiveWith: readonly TableViewFlag[] = NO_FLAGS,
): Partial<TableLayoutConfig> {
  return {
    ...(next && Object.fromEntries(exclusiveWith.map((other) => [other, false]))),
    [flag]: next,
  };
}

/**
 * Persisted alternate-view toggle for any board, stored alongside the other
 * table settings in `rooler-table-settings`. Pass a stable, board-wide
 * `viewKey` (independent of any per-tab/owner-type param) so the mode applies
 * to the whole board and survives reloads.
 */
export function useTableViewFlag(
  viewKey: string,
  flag: TableViewFlag,
  /** Views that can't be on together with this one: turning it on turns them off. */
  exclusiveWith: readonly TableViewFlag[] = NO_FLAGS,
) {
  const enabled = useTableLayoutStore((s) => s.tables[viewKey]?.[flag] ?? false);
  const setTableConfig = useTableLayoutStore((s) => s.setTableConfig);

  const setEnabled = useCallback(
    (next: boolean) => setTableConfig(viewKey, viewFlagChange(flag, next, exclusiveWith)),
    [setTableConfig, viewKey, flag, exclusiveWith],
  );

  return { enabled, setEnabled };
}
