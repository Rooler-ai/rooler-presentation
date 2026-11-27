import type { ReactNode } from "react";
import type { CellData, RowData, TableFeatures } from "@tanstack/react-table";

declare module "@tanstack/react-table" {
  // v9 signature — must match the library's parameter list exactly (see
  // tanstack-table-meta.d.ts).
  interface ColumnMeta<
    in out TFeatures extends TableFeatures,
    in out TData extends RowData,
    TValue extends CellData = CellData,
  > {
    /** Mark column as pinned to the right by default (DataGridTable will compute stickyEnd offsets). */
    pinRight?: boolean;
    /**
     * Let this column absorb leftover horizontal space (grid track becomes
     * `minmax(size, 1fr)`). No effect when the columns already fill the
     * container. Use on a trailing/actions column so narrow tables don't leave
     * an empty gap at the right edge. Its cells contain their inline size, so a
     * long value truncates instead of widening the track past the leftover.
     */
    grow?: boolean;
    /**
     * A CSS custom property (`"--my-width"`, set on an ancestor of the grid)
     * the column's track follows, `size` being its fallback — so a host can
     * resize the column every frame (a dragged splitter) without re-rendering
     * the grid. Offsets of sticky columns to its right still count `size`.
     */
    widthVar?: string;
    /**
     * The column's own loading cell (DataGridTable's skeleton rows) — the
     * loaded cell's shape: two lines, an avatar, chips. `rowIndex` lets the
     * bars vary row to row. Without it the cell is one grey bar.
     */
    skeleton?: (rowIndex: number) => ReactNode;
    /** Pin header/cell to the right of the horizontal scroll container (DataTable). */
    stickyEnd?: {
      offsetRight: number;
      zIndex?: number;
      /** Vertical line between this sticky column and the next one to the right (same token as row borders). */
      dividerAfter?: boolean;
      /**
       * When false, no `border-l` on this cell (e.g. rightmost sticky after neighbor `border-r`).
       * Default: treated as true when omitted.
       */
      leadingBorder?: boolean;
    };
    /** When true, header is not draggable in DataTable column reorder. */
    disableColumnReorder?: boolean;
    /**
     * Header and body cells render their content edge to edge (DataGridTable):
     * no padding, no reorder handle, no column menu around the title. For a
     * column that draws its own inner grid — e.g. the Live Board's week strip.
     */
    flush?: boolean;
    /** When true, скрыть кнопку «закрепить слева». */
    disableUserPinLeft?: boolean;
    /**
     * Render this column's live TanStack cell inside the jspreadsheet cell
     * (via a React portal) instead of its plain-text value. Use for interactive
     * action columns (chat/email) so spreadsheet mode reuses the exact same cell.
     */
    spreadsheetCell?: boolean;
    /**
     * Width (px) this column takes in spreadsheet mode, when the grid's own
     * width reads too wide (or too narrow) on the denser sheet.
     */
    spreadsheetWidth?: number;
    /**
     * Paint this column's spreadsheet cell in the row's own colour — the way a
     * status column is filled in the dispatch sheets. Returns CSS colours (or
     * nothing to leave the cell alone); the fill lands on the `<td>` itself, so
     * it covers the whole cell no matter what the cell renders.
     */
    spreadsheetCellFill?: (row: TData) => { background: string; color: string } | undefined;
    /**
     * Realtime-update signal for spreadsheet mode — the same curated string
     * the column's `CellUpdateFlash` watches in the native grid. The sheet
     * diffs it per data pass and flashes the `<td>` when it changes; columns
     * without one never flash there (deliberate: diffing the raw cell text
     * instead lit the whole board on every fleet-wide ETA/location recompute
     * and froze the tab).
     */
    spreadsheetUpdateSignal?: (row: TData) => string;
  }
}
