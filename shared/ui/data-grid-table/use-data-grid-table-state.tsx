"use client";

import * as React from "react";
import { useTable } from "@tanstack/react-table";
import type {
  ColumnDef,
  ColumnSizingState,
  SortingState,
  OnChangeFn,
  RowData,
  RowSelectionState,
} from "./table-features";
import { dataGridTableFeatures } from "./table-features";
import { useVirtualizer } from "@tanstack/react-virtual";

import {
  DEFAULT_TABLE_DENSITY,
  getEstimatedRowHeightByDensity,
} from "@/shared/lib/data-grid-density";
import {
  DEFAULT_SHOW_HORIZONTAL_BORDERS,
  DEFAULT_SHOW_VERTICAL_BORDERS,
  useTableLayoutStore,
  type TableLayoutConfig,
} from "@/shared/stores";

import {
  SELECT_COL_WIDTH,
  defaultGetRowId,
  isPinnedRightByDefault,
  normalizePinnedColumnOrder,
  insertMissingColumnIds,
  orderUnpinnedIdsByMemorized,
  resolveColumnDefWidth,
} from "./column-state";
import { useRememberedValue } from "@/shared/hooks/use-remembered-value";
import { buildGroupedEntries, dropCollapsedRows, groupedEntryKey } from "./components/row-grouping";

import type {
  DataTableStickyStartCellMeta,
  DataTableStickyEndCellMeta,
} from "@/types/tanstack-table-meta";

/* The layout of a table nobody has customised yet. One shared object, not a literal
   per render: `columnVisibility` is a controlled state slice, and the table's column
   memos key on its identity — a fresh `{}` each pass recomputes the visible-column
   list on every render. */
const EMPTY_TABLE_CONFIG: TableLayoutConfig = { columnOrder: [], columnVisibility: {} };

export type UseDataGridTableStateArgs<TData extends RowData, TValue> = {
  tableId: string;
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  getRowId?: (originalRow: TData, index: number) => string;
  virtualized: boolean;
  estimatedRowHeight: number;
  fetchNextPage?: () => void;
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  scrollFetchThresholdPx: number;
  showToolbarSort: boolean;
  sortUnsortedData?: (data: TData[]) => TData[];
  /** Controlled server-side sorting: state lives outside (URL), data arrives
   *  pre-sorted from the API, the client sort model is bypassed. */
  serverSorting?: {
    sorting: SortingState;
    onSortingChange: OnChangeFn<SortingState>;
  };
  enableSelection?: boolean;
  /** Row ids ticked when the grid mounts (see `DataGridTable`'s prop of the same name). */
  initialSelectedRowIds?: readonly string[];
  enableUserColumnPinLeft: boolean;
  enableUserColumnPinRight: boolean;
  /** Initial border state when the user hasn't overridden it in Table Settings. */
  defaultShowHorizontalBorders?: boolean;
  defaultShowVerticalBorders?: boolean;
  /** Grid grouping column (`DataGridTable groupByColumnId`) — undefined keeps the flat body. */
  groupByColumnId?: string;
  /** Remember which groups are folded (see `DataGridTable`'s prop of the same name). */
  rememberCollapsedGroupsAs?: string | null;
};

export function useDataGridTableState<TData extends RowData, TValue>({
  tableId,
  columns,
  data,
  getRowId: getRowIdProp,
  virtualized,
  estimatedRowHeight,
  fetchNextPage,
  hasNextPage,
  isFetchingNextPage,
  scrollFetchThresholdPx,
  showToolbarSort,
  sortUnsortedData,
  serverSorting,
  enableSelection,
  initialSelectedRowIds,
  enableUserColumnPinLeft,
  enableUserColumnPinRight,
  defaultShowHorizontalBorders,
  defaultShowVerticalBorders,
  groupByColumnId,
  rememberCollapsedGroupsAs = null,
}: UseDataGridTableStateArgs<TData, TValue>) {
  const scrollRef = React.useRef<HTMLDivElement>(null);

  // Per-table selector: the store replaces `tables[tableId]` immutably, so this
  // only re-renders when THIS table's layout changes (not any other table's).
  const storedConfig = useTableLayoutStore((s) => s.tables[tableId]);
  const setTableConfig = useTableLayoutStore((s) => s.setTableConfig);
  const config = storedConfig || EMPTY_TABLE_CONFIG;
  // Stored user choice → the table's own default → the global default.
  const showHorizontalBorders =
    config.showHorizontalBorders ?? defaultShowHorizontalBorders ?? DEFAULT_SHOW_HORIZONTAL_BORDERS;
  const showVerticalBorders =
    config.showVerticalBorders ?? defaultShowVerticalBorders ?? DEFAULT_SHOW_VERTICAL_BORDERS;
  const density = config.density ?? DEFAULT_TABLE_DENSITY;
  const rowHeightEstimate = getEstimatedRowHeightByDensity(density, estimatedRowHeight);

  const selectionEnabled = Boolean(enableSelection);
  const effectivePinnedLeft = React.useMemo(
    () => (enableUserColumnPinLeft ? (config.pinnedLeft ?? []) : []),
    [enableUserColumnPinLeft, config.pinnedLeft],
  );
  const unpinnedRight = React.useMemo(
    () => (enableUserColumnPinRight ? (config.unpinnedRight ?? []) : []),
    [enableUserColumnPinRight, config.unpinnedRight],
  );

  const [internalSorting, setInternalSorting] = React.useState<SortingState>([]);
  const sorting = serverSorting?.sorting ?? internalSorting;
  const handleSortingChange = serverSorting?.onSortingChange ?? setInternalSorting;
  const [columnSizing, setColumnSizing] = React.useState<ColumnSizingState>(
    config.columnSizing || {},
  );
  // v9: a selection map only ever holds `true` — a deselected row is an absent key.
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>(() =>
    Object.fromEntries((initialSelectedRowIds ?? []).map((id) => [id, true as const])),
  );
  const [selectionIncludesFutureFetches, setSelectionIncludesFutureFetches] = React.useState(false);

  const resolveRowId = React.useCallback(
    (row: TData, index: number) => (getRowIdProp ?? defaultGetRowId)(row, index),
    [getRowIdProp],
  );

  const defaultColumnOrder = React.useMemo(() => {
    const ids = columns.map((c) => c.id as string);
    if (selectionEnabled && !ids.includes("select")) return ["select", ...ids];
    return ids;
  }, [columns, selectionEnabled]);

  const rawColumnOrder = React.useMemo(() => {
    let order =
      config.columnOrder.length > 0
        ? insertMissingColumnIds(config.columnOrder, defaultColumnOrder)
        : defaultColumnOrder;
    if (selectionEnabled && order[0] !== "select") {
      order = ["select", ...order.filter((id) => id !== "select")];
    }
    return order;
  }, [config.columnOrder, defaultColumnOrder, selectionEnabled]);

  const columnOrder = React.useMemo(
    () => normalizePinnedColumnOrder(rawColumnOrder, effectivePinnedLeft, selectionEnabled),
    [rawColumnOrder, effectivePinnedLeft, selectionEnabled],
  );

  React.useEffect(() => {
    if (!enableUserColumnPinLeft) return;
    if (config.columnOrder.length === 0) return;
    const norm = normalizePinnedColumnOrder(
      config.columnOrder,
      effectivePinnedLeft,
      selectionEnabled,
    );
    if (norm.join(",") !== config.columnOrder.join(",")) {
      setTableConfig(tableId, { columnOrder: norm });
    }
  }, [
    enableUserColumnPinLeft,
    config.columnOrder,
    effectivePinnedLeft,
    selectionEnabled,
    setTableConfig,
    tableId,
  ]);

  React.useEffect(() => {
    if (!enableUserColumnPinLeft) return;
    if (effectivePinnedLeft.length > 0) return;
    const body = columnOrder.filter((id) => (selectionEnabled ? id !== "select" : true));
    const next = body.join(",");
    const prev = (config.unpinnedOrderMemorized ?? []).join(",");
    if (next === prev) return;
    setTableConfig(tableId, { unpinnedOrderMemorized: body });
  }, [
    enableUserColumnPinLeft,
    effectivePinnedLeft.length,
    columnOrder,
    selectionEnabled,
    setTableConfig,
    tableId,
    config.unpinnedOrderMemorized,
  ]);

  const columnVisibility = config.columnVisibility;

  // Body cells are memoized on this key, so every input that moves a cell's
  // sticky offsets has to be in it. `unpinnedRight` belongs here for the same
  // reason `effectivePinnedLeft` does: without it, toggling "Unpin from right"
  // re-rendered the header (unmemoized) while the cells kept their stale sticky
  // styles — the column's header unpinned but its body stayed stuck.
  // Visibility too: a hidden pinned-right column frees its width, which moves
  // the sticky offsets of the ones still showing.
  const pinLayoutKey = React.useMemo(
    () =>
      `${effectivePinnedLeft.join("|")}__${unpinnedRight.join("|")}__${columnOrder.join("|")}__${JSON.stringify(columnSizing)}__${JSON.stringify(columnVisibility)}`,
    [effectivePinnedLeft, unpinnedRight, columnOrder, columnSizing, columnVisibility],
  );

  const tableData = React.useMemo(() => {
    const ordered = sorting.length > 0 || !sortUnsortedData ? data : sortUnsortedData(data);
    // Dedup by row id. Offset pagination (and realtime upserts) can surface the
    // same row on two pages; without this, two rows share a key and React
    // crashes the virtualized body ("two children with the same key"). Keep the
    // first occurrence.
    const seen = new Set<string>();
    const deduped: TData[] = [];
    for (let i = 0; i < ordered.length; i++) {
      const id = resolveRowId(ordered[i] as TData, i);
      if (seen.has(id)) continue;
      seen.add(id);
      deduped.push(ordered[i] as TData);
    }
    if (deduped.length !== ordered.length && process.env.NODE_ENV !== "production") {
      // Dropping a row is right for a repeated page, and wrong for a `getRowId`
      // that isn't unique (a missing field ids every row `undefined`) — which
      // otherwise shows up only as rows quietly missing from the grid.
      console.warn(
        `[DataGridTable:${tableId}] hid ${ordered.length - deduped.length} of ${ordered.length} rows sharing a row id — check that getRowId reads a field the response actually fills.`,
      );
    }
    return deduped.length === ordered.length ? ordered : deduped;
  }, [data, sorting.length, sortUnsortedData, resolveRowId, tableId]);

  const tableDataRef = React.useRef<TData[]>(tableData);
  tableDataRef.current = tableData;

  const infiniteSelectAll = Boolean(selectionEnabled && fetchNextPage);

  /* A selection that is emptied — the bar's "clear", a bulk action that has
     finished — ends "select all" in that same update. Left to the effect
     below, the flag outlived the clearing by one commit: a bulk action re-reads
     its list as it clears, the new rows arrived in that commit, and the effect
     above checked every one of them right back. */
  const rowSelectionRef = React.useRef(rowSelection);
  rowSelectionRef.current = rowSelection;
  const handleRowSelectionChange = React.useCallback<OnChangeFn<RowSelectionState>>((updater) => {
    const next = typeof updater === "function" ? updater(rowSelectionRef.current) : updater;
    if (Object.keys(next).length === 0) setSelectionIncludesFutureFetches(false);
    setRowSelection(updater);
  }, []);

  React.useEffect(() => {
    if (!infiniteSelectAll || !selectionIncludesFutureFetches) return;
    setRowSelection((prev) => {
      const next = { ...prev };
      let changed = false;
      for (let i = 0; i < tableData.length; i++) {
        const id = resolveRowId(tableData[i]!, i);
        if (!next[id]) {
          next[id] = true;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [tableData, infiniteSelectAll, selectionIncludesFutureFetches, resolveRowId]);

  React.useEffect(() => {
    if (!infiniteSelectAll || !selectionIncludesFutureFetches) return;
    const td = tableDataRef.current;
    if (td.length === 0) return;
    const allOn = td.every((row, i) => rowSelection[resolveRowId(row, i)] === true);
    if (!allOn) setSelectionIncludesFutureFetches(false);
  }, [rowSelection, infiniteSelectAll, selectionIncludesFutureFetches, resolveRowId]);

  const finalColumns = React.useMemo(() => {
    if (!selectionEnabled) return columns;
    const selectionColumn: ColumnDef<TData, TValue> = {
      id: "select",
      // Grid UI will render checkbox controls itself (based on table state).
      header: () => null,
      cell: () => null,
      size: SELECT_COL_WIDTH,
      minSize: SELECT_COL_WIDTH,
      maxSize: SELECT_COL_WIDTH,
      enableSorting: false,
      enableHiding: false,
      enableResizing: false,
      meta: { disableUserPinLeft: true },
    };
    return [selectionColumn, ...columns];
  }, [selectionEnabled, columns]);

  const stickyEndByColumnId = React.useMemo(() => {
    if (!enableUserColumnPinRight) return undefined;

    const unpinnedSet = new Set(unpinnedRight);
    // A hidden pinned column takes no room, so it must not push the others in.
    const pinRightIds = columnOrder.filter((id) => {
      const def = finalColumns.find((c) => c.id === id);
      return Boolean(
        def &&
        isPinnedRightByDefault(def) &&
        !unpinnedSet.has(id) &&
        columnVisibility[id] !== false,
      );
    });

    if (pinRightIds.length === 0) return undefined;

    const widthOf = (id: string) =>
      (typeof columnSizing[id] === "number" ? columnSizing[id] : undefined) ??
      resolveColumnDefWidth(id, finalColumns);

    const map: Record<string, DataTableStickyEndCellMeta> = {};

    for (let i = pinRightIds.length - 1; i >= 0; i--) {
      const id = pinRightIds[i]!;
      const widthsRight = pinRightIds.slice(i + 1).map(widthOf);
      const offsetRight = widthsRight.reduce((acc, w) => acc + w, 0);
      const zIndex = 12 - (pinRightIds.length - 1 - i);
      map[id] = {
        offsetRight,
        zIndex,
        dividerAfter: i < pinRightIds.length - 1,
        leadingBorder: i === 0,
      };
    }

    return map;
  }, [
    enableUserColumnPinRight,
    unpinnedRight,
    columnOrder,
    finalColumns,
    columnSizing,
    columnVisibility,
  ]);

  const handleTogglePinLeft = React.useCallback(
    (columnId: string) => {
      if (!enableUserColumnPinLeft || columnId === "select") return;
      const colDef = finalColumns.find((c) => c.id === columnId);
      if (!colDef || colDef.meta?.disableUserPinLeft) return;
      if (isPinnedRightByDefault(colDef)) return;

      const pinned = config.pinnedLeft ?? [];
      const isPinned = pinned.includes(columnId);
      const nextPinned = isPinned ? pinned.filter((id) => id !== columnId) : [...pinned, columnId];

      let nextOrder: string[];
      if (isPinned) {
        const pinSet = new Set(nextPinned);
        const defaultBody = defaultColumnOrder.filter((id) =>
          selectionEnabled ? id !== "select" : true,
        );
        const restIds = columnOrder.filter(
          (id) => (selectionEnabled ? id !== "select" : true) && !pinSet.has(id),
        );
        const sortedRest = orderUnpinnedIdsByMemorized(
          restIds,
          config.unpinnedOrderMemorized,
          defaultBody,
        );
        const pinnedOrdered = nextPinned.filter((id) => columnOrder.includes(id));
        nextOrder = selectionEnabled
          ? ["select", ...pinnedOrdered, ...sortedRest]
          : [...pinnedOrdered, ...sortedRest];
      } else {
        nextOrder = normalizePinnedColumnOrder(columnOrder, nextPinned, selectionEnabled);
      }

      setTableConfig(tableId, {
        pinnedLeft: nextPinned,
        columnOrder: nextOrder,
      });
    },
    [
      enableUserColumnPinLeft,
      finalColumns,
      config.pinnedLeft,
      config.unpinnedOrderMemorized,
      columnOrder,
      selectionEnabled,
      defaultColumnOrder,
      setTableConfig,
      tableId,
    ],
  );

  const handleTogglePinRight = React.useCallback(
    (columnId: string) => {
      if (!enableUserColumnPinRight || columnId === "select") return;
      const colDef = finalColumns.find((c) => c.id === columnId);
      if (!colDef) return;
      if (!isPinnedRightByDefault(colDef)) return;

      const list = config.unpinnedRight ?? [];
      const isUnpinned = list.includes(columnId);
      const next = isUnpinned ? list.filter((id) => id !== columnId) : [...list, columnId];
      setTableConfig(tableId, { unpinnedRight: next });
    },
    [enableUserColumnPinRight, finalColumns, config.unpinnedRight, setTableConfig, tableId],
  );

  const stickyStartByColumnId = React.useMemo(() => {
    if (!enableUserColumnPinLeft || effectivePinnedLeft.length === 0) return undefined;
    const map: Record<string, DataTableStickyStartCellMeta> = {};
    let left = selectionEnabled ? SELECT_COL_WIDTH : 0;
    // A hidden pinned column takes no room, so it must not push the next one right.
    const pinnedInOrder = columnOrder.filter(
      (id) => id !== "select" && effectivePinnedLeft.includes(id) && columnVisibility[id] !== false,
    );
    pinnedInOrder.forEach((id, idx) => {
      const w =
        (typeof columnSizing[id] === "number" ? columnSizing[id] : undefined) ??
        resolveColumnDefWidth(id, finalColumns);
      map[id] = { offsetLeft: left, zIndex: 2 + idx };
      left += w;
    });
    return Object.keys(map).length ? map : undefined;
  }, [
    enableUserColumnPinLeft,
    effectivePinnedLeft,
    columnOrder,
    columnSizing,
    selectionEnabled,
    finalColumns,
    columnVisibility,
  ]);

  const liveTable = useTable({
    features: dataGridTableFeatures,
    data: tableData,
    // `TValue` is a per-column detail; the table itself is built over the
    // widened column list (v9 made the value type invariant).
    columns: finalColumns as ColumnDef<TData, unknown>[],
    getRowId: getRowIdProp ?? defaultGetRowId,
    defaultColumn: { minSize: 72, maxSize: 640 },
    state: {
      sorting,
      columnSizing,
      columnVisibility,
      columnOrder,
      rowSelection,
    },
    onSortingChange: handleSortingChange,
    manualSorting: Boolean(serverSorting),
    onColumnSizingChange: setColumnSizing,
    onRowSelectionChange: handleRowSelectionChange,
    enableRowSelection: selectionEnabled,
    enableColumnResizing: true,
    onColumnVisibilityChange: (updater) => {
      const newVisibility = typeof updater === "function" ? updater(columnVisibility) : updater;
      setTableConfig(tableId, { columnVisibility: newVisibility });
    },
    onColumnOrderChange: (updater) => {
      const newOrder = typeof updater === "function" ? updater(columnOrder) : updater;
      const normalized = normalizePinnedColumnOrder(
        newOrder,
        effectivePinnedLeft,
        selectionEnabled,
      );
      setTableConfig(tableId, { columnOrder: normalized });
    },
    columnResizeMode: "onChange",
    enableSortingRemoval: Boolean(showToolbarSort),
    meta: {
      stickyStartByColumnId,
      stickyEndByColumnId,
      toggleColumnPinLeft: handleTogglePinLeft,
      toggleColumnPinRight: handleTogglePinRight,
      enableUserPinLeftControls: enableUserColumnPinLeft,
      enableUserPinRightControls: enableUserColumnPinRight,
      pinnedLeft: effectivePinnedLeft,
      unpinnedRight,
      selectionIncludesFutureFetches,
      setSelectionIncludesFutureFetches,
    },
  });

  /* ONE table object for the life of the grid — what v8's `useReactTable` gave us.
     v9's adapter returns `{ ...table, options, state }` memoized on the options
     object, and ours is a literal, so it is a NEW object every render. The grid is
     built on the reference being stable: the spreadsheet keys its worksheet build
     on it, and a fresh reference per render tore the sheet down on every pass —
     jspreadsheet redrew the text cells, but the React portal cells (Drivers,
     Truck, Status, Appointment…) kept mounting into `<td>`s that no longer existed.
     Every copy carries the same method closures over the same core instance; only
     `options` and `state` differ, so those two are refreshed on the first copy. */
  const tableRef = React.useRef(liveTable);
  const table = tableRef.current;
  // The adapter types both as readonly; they are plain own properties of a spread copy.
  Object.assign(table, { options: liveTable.options, state: liveTable.state });

  React.useEffect(() => {
    const isResizing = table.store.state.columnResizing.isResizingColumn;
    if (isResizing || Object.keys(columnSizing).length === 0) return;

    const prevSizing = config.columnSizing ?? {};
    if (JSON.stringify(columnSizing) !== JSON.stringify(prevSizing)) {
      setTableConfig(tableId, { columnSizing });
    }
  }, [columnSizing, setTableConfig, tableId, table, config.columnSizing]);

  const rows = table.getRowModel().rows;

  // Grid grouping (`groupByColumnId`): the body draws `visibleEntries` — one
  // header per group, then the rows of the groups that aren't folded — and the
  // virtualizer counts those lines. Both stay `undefined` while grouping is
  // off, so the flat body and its virtualizer are exactly as before. The row
  // model itself is never grouped: selection, sorting and pinning see flat rows.
  const groupedEntries = React.useMemo(
    () => (groupByColumnId ? buildGroupedEntries(rows, groupByColumnId) : undefined),
    [rows, groupByColumnId],
  );
  /* Folded group labels. Remembered (per user + company, via
     `rememberCollapsedGroupsAs`) for tables that opt in: a dispatcher folds
     the crews they are not working today, and having that undone by a trip to
     another page was the other half of the "my board resets" report. Without
     the key this stays per instance, as it always was. */
  const rememberedCollapsed = useRememberedValue(
    rememberCollapsedGroupsAs ? `table-collapsed-groups:${rememberCollapsedGroupsAs}` : null,
  );
  const [collapsedGroups, setCollapsedGroups] = React.useState<Record<string, boolean>>(() => {
    const stored = rememberedCollapsed.read();
    if (!stored) return {};
    try {
      const labels: unknown = JSON.parse(stored);
      if (!Array.isArray(labels)) return {};
      return Object.fromEntries(
        labels.filter((label): label is string => typeof label === "string").map((l) => [l, true]),
      );
    } catch {
      return {};
    }
  });
  const toggleGroup = React.useCallback(
    (label: string) => {
      setCollapsedGroups((prev) => {
        const next =
          prev[label] === true
            ? Object.fromEntries(Object.entries(prev).filter(([key]) => key !== label))
            : { ...prev, [label]: true };
        const folded = Object.keys(next);
        rememberedCollapsed.write(folded.length > 0 ? JSON.stringify(folded) : null);
        return next;
      });
    },
    [rememberedCollapsed],
  );
  const visibleEntries = React.useMemo(
    () => (groupedEntries ? dropCollapsedRows(groupedEntries, collapsedGroups) : undefined),
    [groupedEntries, collapsedGroups],
  );

  const rowVirtualizer = useVirtualizer({
    count: virtualized ? (visibleEntries ?? rows).length : 0,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeightEstimate,
    overscan: 20,
    getItemKey: (index) => {
      if (visibleEntries) {
        const entry = visibleEntries[index];
        return entry ? groupedEntryKey(entry) : String(index);
      }
      return rows[index]?.id ?? String(index);
    },
  });

  const handleScroll = React.useCallback(() => {
    const el = scrollRef.current;
    if (!el || !fetchNextPage || !hasNextPage || isFetchingNextPage) return;
    // Prefetch ~1.5 viewport-heights before the bottom (floor: configured px) so the next
    // page lands before the user reaches the end — the "Loading more…" row stays unseen.
    const threshold = Math.max(scrollFetchThresholdPx, el.clientHeight * 1.5);
    if (el.scrollHeight - el.scrollTop - el.clientHeight < threshold) {
      void fetchNextPage();
    }
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, scrollFetchThresholdPx]);

  return {
    table,
    rows,
    scrollRef,
    handleScroll,
    rowVirtualizer,
    columnOrder,
    stickyStartByColumnId,
    pinLayoutKey,
    selectionEnabled,
    effectivePinnedLeft,
    columnSizing,
    resolveRowId,
    tableData,
    selectionIncludesFutureFetches,
    setSelectionIncludesFutureFetches,
    showHorizontalBorders,
    showVerticalBorders,
    density,
    rowHeightEstimate,
    visibleEntries,
    collapsedGroups,
    toggleGroup,
  };
}
