"use client";

import * as React from "react";

import type { ExportQuery } from "@/shared/api/generated/models";

import type { RowData, RowSelectionState, Table as TanstackTable } from "./table-features";

/** Column-filter state as the `filters` record the export dialog takes (also
 *  used by tables that place their own export cell — see Brokers). */
export const buildColumnFilterRecord = <TData extends RowData>(
  table: TanstackTable<TData>,
): Record<string, unknown> => {
  const filterRecord: Record<string, unknown> = {};
  table.store.state.columnFilters.forEach((f) => {
    if (f.value !== undefined && f.value !== null && f.value !== "") {
      filterRecord[f.id] = f.value;
    }
  });
  return filterRecord;
};

/** The toolbar Export, ready to bind to any button: see `exportButton="custom"`. */
export interface ToolbarExportControl {
  /** Checked rows in selection mode, the board total once narrowed, else 0 (hidden). */
  badgeCount: number;
  title: string | undefined;
  disabled: boolean;
  onClick: () => void;
}

/** Which export the one toolbar button runs — see `useToolbarExport`. */
export type ToolbarExportMode = "selection" | "board";

/** What the toolbar Export shows and which export it runs, before it is bound to a click. */
export interface ToolbarExportDecision {
  /** `true`: the checked rows (`onExport`); `false`: the whole board (`onExportAll`). */
  exportsSelection: boolean;
  badgeCount: number;
  title: string | undefined;
  disabled: boolean;
}

/**
 * The toolbar Export's decision, apart from React: selection or board, its
 * badge, title and disabled state. `null` = no button at all (nothing to
 * export the board with, and no selection to export instead).
 */
export function resolveToolbarExport({
  selectedCount,
  selectsWholeBoard,
  mode,
  exportRowCount,
  canExportAll,
  isExportDisabled,
}: {
  /** Checked rows tracked for the toolbar (0 when the table doesn't route them there). */
  selectedCount: number;
  /** The header's "select all": the whole board, exported as the board query. */
  selectsWholeBoard: boolean;
  mode: ToolbarExportMode;
  /** The board's server total once narrowed; `undefined` = not narrowed. */
  exportRowCount: number | null | undefined;
  /** The table passed `onExportAll`. */
  canExportAll: boolean;
  isExportDisabled: boolean;
}): ToolbarExportDecision | null {
  const boardNarrowed = exportRowCount !== undefined;
  const exportsSelection =
    !selectsWholeBoard && selectedCount > 0 && (mode === "selection" || !boardNarrowed);
  if (!canExportAll && !exportsSelection) return null;

  const badgeCount = exportsSelection ? selectedCount : (exportRowCount ?? 0);
  return {
    exportsSelection,
    badgeCount,
    disabled: isExportDisabled || (!exportsSelection && !canExportAll),
    title: exportsSelection
      ? `Export ${selectedCount} selected ${selectedCount === 1 ? "row" : "rows"}`
      : badgeCount > 0
        ? `Export ${badgeCount} ${badgeCount === 1 ? "row" : "rows"}`
        : undefined,
  };
}

interface UseToolbarExportParams<TData extends RowData> {
  table: TanstackTable<TData>;
  /** The table's selection map (`table.store.state.rowSelection`). */
  rowSelection: RowSelectionState;
  /** "Select all" covers rows not fetched yet (`useDataGridTableState`). */
  selectsWholeBoard: boolean;
  setSelectsWholeBoard: (value: boolean) => void;
  onExport?: (
    selectedRows: TData[],
    filters?: Record<string, unknown>,
    selectedRowIds?: string[],
  ) => void;
  onExportAll?: (
    filters?: Record<string, unknown>,
    query?: ExportQuery,
    rowCount?: number | null,
  ) => void;
  exportQuery?: ExportQuery;
  exportRowCount?: number | null;
  exportSelectionViaToolbar: boolean;
  isExportDisabled?: boolean;
}

/**
 * The one Export of a `DataGridTable` toolbar, resolved once: the built-in
 * toolbar button and a table's own button (`exportButton="custom"`) bind to the
 * same control. `null` = no Export. The props are `DataGridTable`'s own
 * (`onExport`, `onExportAll`, `exportQuery`, `exportRowCount`,
 * `exportSelectionViaToolbar`, `isExportDisabled`) — see their docs there.
 */
export function useToolbarExport<TData extends RowData>({
  table,
  rowSelection,
  selectsWholeBoard,
  setSelectsWholeBoard,
  onExport,
  onExportAll,
  exportQuery,
  exportRowCount,
  exportSelectionViaToolbar,
  isExportDisabled,
}: UseToolbarExportParams<TData>): ToolbarExportControl | null {
  // The toolbar Export only tracks the selection when asked to. The selection
  // map (v9: only `true` entries) is the source of truth, not the row model —
  // it keeps rows the current filter hides, which is what the user checked.
  const trackToolbarSelection = exportSelectionViaToolbar && Boolean(onExport);
  const toolbarSelectedIds = React.useMemo(
    () => (trackToolbarSelection ? Object.keys(rowSelection) : []),
    [trackToolbarSelection, rowSelection],
  );
  const toolbarExportSelection = React.useMemo(
    () =>
      trackToolbarSelection
        ? table.getFilteredSelectedRowModel().rows.map((row) => row.original)
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- rowSelection is the real trigger
    [trackToolbarSelection, table, rowSelection],
  );

  // Which export the one toolbar button runs: the user's latest action wins.
  // A check → selection; a filter / search change → board (the selection is
  // kept, so the next check resumes it); clearing the selection → board. Sort
  // is not a narrowing, so it does not flip the mode. Board mode only holds
  // while the board is actually narrowed: once the filters are cleared there is
  // no board count to show, so a kept selection takes the button back.
  const [toolbarExportMode, setToolbarExportMode] = React.useState<ToolbarExportMode>("board");
  const selectedIdCount = toolbarSelectedIds.length;
  React.useEffect(() => {
    setToolbarExportMode(selectedIdCount > 0 ? "selection" : "board");
  }, [selectedIdCount]);
  const narrowingKey = JSON.stringify([
    exportQuery?.filters ?? null,
    exportQuery?.search ?? null,
    exportQuery?.params ?? null,
  ]);
  // "Select all" (the header checkbox) means the whole board, not the rows
  // loaded so far: it exports as the board query, and it does not survive a
  // narrowing — otherwise the grid would keep auto-adding the new filter's
  // rows to a selection the user never made. Individually checked rows do.
  const selectsWholeBoardRef = React.useRef(selectsWholeBoard);
  selectsWholeBoardRef.current = selectsWholeBoard;
  React.useEffect(() => {
    setToolbarExportMode("board");
    if (exportSelectionViaToolbar && selectsWholeBoardRef.current) {
      setSelectsWholeBoard(false);
      table.resetRowSelection();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a narrowing is the only trigger
  }, [narrowingKey]);

  return React.useMemo<ToolbarExportControl | null>(() => {
    const decision = resolveToolbarExport({
      selectedCount: toolbarSelectedIds.length,
      selectsWholeBoard,
      mode: toolbarExportMode,
      exportRowCount,
      canExportAll: Boolean(onExportAll),
      isExportDisabled: Boolean(isExportDisabled),
    });
    if (!decision) return null;

    const filterRecord = buildColumnFilterRecord(table);
    const { exportsSelection, ...control } = decision;
    return {
      ...control,
      onClick: () =>
        exportsSelection
          ? onExport?.(toolbarExportSelection, filterRecord, toolbarSelectedIds)
          : onExportAll?.(filterRecord, exportQuery, exportRowCount),
    };
  }, [
    onExport,
    onExportAll,
    exportQuery,
    exportRowCount,
    selectsWholeBoard,
    toolbarExportMode,
    toolbarSelectedIds,
    toolbarExportSelection,
    isExportDisabled,
    table,
  ]);
}
