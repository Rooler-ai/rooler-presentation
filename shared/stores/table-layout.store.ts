/**
 * Persisted layout for DataTable instances (column order, visibility, sizing).
 * Client-only — server data stays in TanStack Query.
 *
 * localStorage key `rooler-table-settings` is kept so users keep saved layouts.
 *
 * Consumers: `useTableLayoutStore` from `@/shared/stores`.
 */
import { create, type StateCreator } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { type TableDensity } from "@/shared/lib/data-grid-density";

/**
 * Grid border defaults — what a table shows until the user flips the switch in
 * Table Settings (a persisted per-table choice always wins). Both lines are
 * on: every list table is grid-lined per the design refresh. A table that
 * wants otherwise passes `DataGridTable defaultShow*Borders={false}`.
 */
export const DEFAULT_SHOW_HORIZONTAL_BORDERS = true;
export const DEFAULT_SHOW_VERTICAL_BORDERS = true;

/** Sheet-wide text alignment choices for spreadsheet mode. */
export type SpreadsheetAlign = "left" | "center" | "right";

export interface TableLayoutConfig {
  columnOrder: string[];
  columnVisibility: Record<string, boolean>;
  columnSizing?: Record<string, number>;
  /** Id колонок, закреплённых слева (сразу после `select`, если он есть); порядок = слева направо. */
  pinnedLeft?: string[];
  /** Id колонок, откреплённых справа (stickyEnd → обычная колонка). */
  unpinnedRight?: string[];
  /**
   * Порядок data-колонок (без `select`) при отсутствии пинов.
   * Пока `pinnedLeft` пуст — обновляется при DnD; при любом пине замирает до снятия всех (порядок «до пина» для восстановления).
   */
  unpinnedOrderMemorized?: string[];
  /** UI grid borders toggles (DataGridTable). */
  showHorizontalBorders?: boolean;
  showVerticalBorders?: boolean;
  /** UI grid density (DataGridTable). */
  density?: TableDensity;
  /** Render the grid through `@jspreadsheet-ce/react` instead of the native body (opt-in tables). */
  spreadsheet?: boolean;
  /** Spreadsheet mode: wrap cell text instead of clipping (rows grow to fit). Unset = OFF. */
  spreadsheetWordWrap?: boolean;
  /** Spreadsheet mode: horizontal text alignment for the whole sheet. Unset = "left" (matches the native grid and portal cells). */
  spreadsheetAlign?: SpreadsheetAlign;
  /**
   * Spreadsheet mode: render every cell in capitals. Presentation only — the
   * underlying values, and therefore anything copied out of the sheet, keep
   * their real casing. Unset = OFF.
   */
  spreadsheetUppercase?: boolean;
  /** Highlight realtime updates (cell flash + row stripe) — opt-in tables; unset = ON. */
  updateFlash?: boolean;
  /** Fold rows under collapsible group headers — opt-in tables with a group column (Live Board by dispatcher). */
  grouped?: boolean;
  /** Show a calendar view instead of the table body (opt-in tables, e.g. Compliance). */
  calendar?: boolean;
  /** Show an org-chart view instead of the table body (opt-in tables, e.g. Department members). */
  orgChart?: boolean;
  /** Live Board: the Merged Board (Live Board + Calendar) instead of the plain board. */
  mergedBoard?: boolean;
}

interface TableLayoutState {
  tables: Record<string, TableLayoutConfig>;
  setTableConfig: (tableId: string, config: Partial<TableLayoutConfig>) => void;
  resetTableConfig: (tableId: string, defaultOrder: string[]) => void;
}

const tableLayoutSlice: StateCreator<TableLayoutState> = (set) => ({
  tables: {},

  setTableConfig: (tableId, config) =>
    set((state) => {
      const prev = state.tables[tableId];
      const base: TableLayoutConfig = prev ?? {
        columnOrder: [],
        columnVisibility: {},
        columnSizing: {},
      };
      return {
        tables: {
          ...state.tables,
          [tableId]: { ...base, ...config },
        },
      };
    }),

  resetTableConfig: (tableId, defaultOrder) =>
    set((state) => ({
      tables: {
        ...state.tables,
        [tableId]: {
          columnOrder: defaultOrder,
          columnVisibility: {},
          columnSizing: {},
          pinnedLeft: [],
          unpinnedRight: [],
          unpinnedOrderMemorized: undefined,
          showHorizontalBorders: DEFAULT_SHOW_HORIZONTAL_BORDERS,
          showVerticalBorders: DEFAULT_SHOW_VERTICAL_BORDERS,
          density: "default",
          spreadsheet: false,
          spreadsheetWordWrap: false,
          spreadsheetAlign: undefined,
          spreadsheetUppercase: false,
        },
      },
    })),
});

export const useTableLayoutStore = create<TableLayoutState>()(
  persist(tableLayoutSlice, {
    name: "rooler-table-settings",
    storage: createJSONStorage(() => localStorage),
  }) as unknown as StateCreator<TableLayoutState, [], []>,
);
