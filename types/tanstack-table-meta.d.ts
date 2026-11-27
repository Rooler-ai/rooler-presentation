import type { RowData, TableFeatures } from "@tanstack/react-table";

export type DataTableStickyStartCellMeta = {
  offsetLeft: number;
  zIndex: number;
};

export type DataTableStickyEndCellMeta = {
  offsetRight: number;
  zIndex?: number;
  dividerAfter?: boolean;
  leadingBorder: boolean;
};

declare module "@tanstack/react-table" {
  // v9 signature: the feature set comes first. The parameter list must match the
  // library's exactly — `skipLibCheck` hides a mismatch here, and a mismatched
  // merge silently binds `TData` to the wrong slot.
  interface TableMeta<in out TFeatures extends TableFeatures, in out TData extends RowData> {
    stickyStartByColumnId?: Record<string, DataTableStickyStartCellMeta>;
    stickyEndByColumnId?: Record<string, DataTableStickyEndCellMeta>;
    toggleColumnPinLeft?: (columnId: string) => void;
    toggleColumnPinRight?: (columnId: string) => void;
    enableUserPinLeftControls?: boolean;
    enableUserPinRightControls?: boolean;
    pinnedLeft?: readonly string[];
    unpinnedRight?: readonly string[];
    selectionIncludesFutureFetches?: boolean;
    setSelectionIncludesFutureFetches?: (value: boolean) => void;
  }
}
