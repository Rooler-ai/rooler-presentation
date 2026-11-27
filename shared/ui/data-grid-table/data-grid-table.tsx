"use client";

import * as React from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import type {
  ColumnDef,
  OnChangeFn,
  SortingState,
  Table as TanstackTable,
  RowData,
} from "./table-features";

import type { ExportQuery } from "@/shared/api/generated/models";
import {
  DataTableToolbar,
  BulkActionsDropdown,
  TableExportIconButton,
  type BulkActionItem,
  type DataTableToolbarVariant,
  type TableSettingsPage,
} from "@/shared/ui/table-toolbar";
import { forwardHorizontalWheel } from "./horizontal-wheel";

import { DataGridColumnDnDGridRootProvider } from "./column-dnd-grid-root-context";
import { DataGridDensityProvider } from "./data-grid-density-context";
import { UpdateFlashProvider, useTrailingTrue } from "./components/update-flash";
import { DataGridBody } from "./components/body";
import { DataGridHeaderRow } from "./components/header-row";
import { DataGridFooterRow } from "./components/footer-row";
import { DataGridTableSkeleton } from "./components/data-grid-table-skeleton";
import { DataGridSpreadsheetSkeleton } from "./components/spreadsheet-skeleton";
import { useDataGridColumnLayout } from "./use-data-grid-column-layout";
import { useDataGridTableState } from "./use-data-grid-table-state";
import {
  buildColumnFilterRecord,
  useToolbarExport,
  type ToolbarExportControl,
} from "./use-toolbar-export";
import { cn } from "@/shared/lib/cn";
import { useTableLayoutStore } from "@/shared/stores";
import { CompactErrorFallback, ReportingBoundary } from "@/shared/ui/error-boundary";
import { InfiniteScrollSentinel } from "@/shared/ui/infinite-scroll-sentinel";

// Lazy so `@jspreadsheet-ce/react` (bundle + CSS) only loads in spreadsheet mode.
const DataGridSpreadsheet = React.lazy(() =>
  import("./components/spreadsheet").then((m) => ({ default: m.DataGridSpreadsheet })),
);

export interface DataGridTableProps<TData extends RowData, TValue> {
  tableId: string;
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  getRowId?: (originalRow: TData, index: number) => string;
  isLoading?: boolean;

  virtualized?: boolean;
  estimatedRowHeight?: number;

  fetchNextPage?: () => void;
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  scrollFetchThresholdPx?: number;

  showToolbarSort?: boolean;
  renderToolbarLeft?: (table: TanstackTable<TData>) => React.ReactNode;
  /**
   * Right cluster (counterpart to `renderToolbarLeft`). `tools.exportControl`
   * is the toolbar Export — badge, title, disabled state and click — for a
   * table that draws the button itself (`exportButton="custom"`);
   * `tools.settingsMenu` the Table Settings menu as a group cell
   * (`settingsButton="custom"`), else null.
   */
  renderToolbarRight?: (
    table: TanstackTable<TData>,
    tools: { exportControl: ToolbarExportControl | null; settingsMenu: React.ReactNode },
  ) => React.ReactNode;
  /**
   * `"custom"`: the grid computes the Export (selection vs board, badge count)
   * but draws no button — the table places it, e.g. as a cell of a segmented
   * group, from `renderToolbarRight`'s `tools.exportControl`.
   */
  exportButton?: "toolbar" | "custom";
  /**
   * `"custom"`: no standalone settings gear — `renderToolbarRight` gets the
   * Table Settings menu on a `ButtonsGroupItem` trigger as `tools.settingsMenu`,
   * to sit in the table's own `ButtonsGroup` (Figma 5820:100567: [settings |
   * export], with `exportButton="custom"`).
   */
  settingsButton?: "toolbar" | "custom";
  title?: string;
  actions?: React.ReactNode;
  /** Right cluster: rendered before the table settings (gear) button */
  renderToolbarEnd?: React.ReactNode;
  /**
   * Right cluster: rendered after the table settings (gear) — a trailing right CTA.
   * A function receives the `table`, so the CTA can react to selection/state.
   */
  renderToolbarAfterSettings?: React.ReactNode | ((table: TanstackTable<TData>) => React.ReactNode);

  sortUnsortedData?: (data: TData[]) => TData[];
  /** Server-side sorting (see shared/ui/data-grid-table/server-sorting.ts):
   *  pass URL-synced state from `useUrlTableSort` and feed its `sortParam`
   *  into the list hook. */
  serverSorting?: {
    sorting: SortingState;
    onSortingChange: OnChangeFn<SortingState>;
  };
  enableSelection?: boolean;
  renderBulkActions?: (
    selectedRows: TData[],
    table: TanstackTable<TData>,
    helpers: { clearSelection: () => void },
  ) => React.ReactNode;
  /** Keep the toolbar in its normal layout while rows are selected (no bulk-actions
   *  swap) — for screens with a persistent selection CTA (`renderToolbarAfterSettings`). */
  disableBulkActionsBar?: boolean;
  /**
   * Called with the checked rows' ids whenever the selection changes — for a host whose
   * own toolbar, outside the grid, acts on the selection. Ids come from the selection map,
   * so rows a filter hides still count. Pass a stable callback (e.g. a state setter).
   */
  onSelectionChange?: (selectedRowIds: string[]) => void;
  /**
   * Row ids (as `getRowId` gives them) ticked when the grid mounts — a picker
   * opened for someone in particular. Read once: later changes are ignored,
   * and remounting the grid (a new `key`) applies it again.
   */
  initialSelectedRowIds?: readonly string[];
  /** Row checkboxes without the header's "select all" — rows are picked one by one. */
  hideSelectAll?: boolean;
  /**
   * Receives the body's scroll element (and `null` on unmount) — for a host that drives
   * or mirrors the grid's scroll, e.g. two grids scrolled as one (`useSyncedScrollPair`).
   * The grid keeps its own handle on the node; this is a second one.
   */
  scrollContainerRef?: React.RefCallback<HTMLDivElement>;
  /**
   * The host draws the horizontal scrollbar (`ScrollbarX` on the body from
   * `scrollContainerRef`) — e.g. one bar under the scrolling columns and
   * another under a pinned pane that scrolls on its own. The body hides its
   * own sideways bar and moves on sideways wheel / trackpad input itself.
   */
  externalHorizontalScrollbar?: boolean;
  /**
   * Export the checked rows. `selectedRowIds` (toolbar mode only) is every
   * selected row id — a selection is keyed by row id and survives the board's
   * filter changes, so it can include rows the table no longer shows; `selectedRows`
   * is the loaded subset. A selection export sends only those rows — never the
   * board query.
   */
  onExport?: (
    selectedRows: TData[],
    filters?: Record<string, unknown>,
    selectedRowIds?: string[],
  ) => void;
  /** Export full filtered table (no row selection). */
  onExportAll?: (
    filters?: Record<string, unknown>,
    query?: ExportQuery,
    rowCount?: number | null,
  ) => void;
  /**
   * How many rows a whole-table export covers — the board's server total. Pass
   * it once the board's own filters / search narrow the list: the toolbar Export
   * wears it as its badge and the export dialog repeats it. `null` = narrowed
   * but the total is still loading; leave it `undefined` for the unfiltered
   * table — that is how the grid knows the board is not narrowed at all.
   */
  exportRowCount?: number | null;
  /**
   * The board's own list query — the `filters` / `sort` / `search` (and any
   * other list params) the table is currently fetched with. Forwarded to
   * `onExport` / `onExportAll` so the file holds exactly the rows on screen
   * (`docs/guides/table-export.md`). Tables that filter server-side pass
   * it; the flat column-filter record stays for the ones that don't.
   */
  exportQuery?: ExportQuery;
  /**
   * Route the selected-rows export through the toolbar's Export button instead
   * of the "N selected" menu: the left cluster never swaps to the bulk bar and
   * the one button serves both exports, the user's latest action deciding
   * which. Checking a row puts it in selection mode (badge = checked rows,
   * `onExport` with their ids only); changing the board's filters / search puts
   * it in board mode (badge = `exportRowCount`, `onExportAll` with `exportQuery`).
   * The selection itself is kept across filter changes, so the next check
   * resumes it. Pass a stable `getRowId` (the record uuid) with this.
   */
  exportSelectionViaToolbar?: boolean;
  isExportDisabled?: boolean;
  /**
   * Spell the export button out (`"Export"`) instead of the default icon-only square.
   * Opt-in: only tables whose Figma shows a labelled button pass this.
   */
  exportLabel?: string;
  bulkActions?: BulkActionItem[] | ((selected: TData[]) => BulkActionItem[]);

  enableUserColumnPinLeft?: boolean;
  enableUserColumnPinRight?: boolean;

  /**
   * Seed the initial "Borders" state (Table Settings) when the user hasn't
   * toggled it for this `tableId` yet — a persisted user choice always wins.
   * Both lines are on by default (`DEFAULT_SHOW_*_BORDERS` in
   * `@/shared/stores`); pass `false` to opt a table out.
   */
  defaultShowHorizontalBorders?: boolean;
  defaultShowVerticalBorders?: boolean;

  /** Обёртка вокруг тулбара (например command bar с табами секции) */
  renderToolbar?: (toolbar: React.ReactNode) => React.ReactNode;
  toolbarVariant?: DataTableToolbarVariant;
  /** Сторона кнопки сортировки в тулбаре: `start` (по умолчанию) или `end`. */
  toolbarSortAlign?: "start" | "end";
  /** Remove the toolbar's horizontal padding (flush to the table container). */
  flushToolbar?: boolean;
  /** Снять обрезку и вертикальные отступы у тулбара (встроенные таблицы в detail-панелях). */
  unclippedToolbar?: boolean;
  /** Compact mode for constrained vertical layouts (removes extra top spacing). */
  compactLayout?: boolean;
  /**
   * Size the grid to its content instead of filling the available height.
   * With few rows the table only takes the height it needs; once rows exceed
   * the available space it caps out and the body scrolls (infinite scroll
   * still works). Defaults to `false` (fill height).
   */
  autoHeight?: boolean;
  /**
   * Per-row action affordance rendered as an absolute overlay anchored to the
   * row's right edge (always visible) — instead of a dedicated column.
   */
  renderRowActions?: (row: TData) => React.ReactNode;
  /**
   * Per-row floating card instead of a dedicated column, for state that needs
   * a decision (e.g. "approve this status change?"). Return `null` for rows
   * that don't need it; only those rows pay for `position: relative`. Grid
   * mode only — not rendered in spreadsheet mode (jspreadsheet owns row
   * layout there, not React); give spreadsheet users an equivalent
   * affordance via a cell instead.
   */
  renderRowOverlay?: (row: TData) => React.ReactNode;
  /**
   * Extra class names for a row driven by its own data (e.g. highlighting a
   * route deviation) — merged onto the row's base classes. Return `undefined`
   * for rows that don't need it. Grid mode only, same reasoning as
   * `renderRowOverlay`.
   */
  getRowClassName?: (row: TData) => string | undefined;
  /**
   * A row's own panel, drawn under it across every column (an e-sign
   * package's documents and actions) for the rows whose id (`getRowId`) is
   * `true` in `expandedRowIds`. It lives inside the row's box, so the
   * virtualizer measures both as one line and a panel that grows re-measures.
   * The caller owns the open set and the toggle (`onRowClick`, a chevron
   * cell); clicks inside the panel never reach `onRowClick`. Grid mode only.
   */
  renderExpandedRow?: (row: TData) => React.ReactNode;
  /** The open rows of `renderExpandedRow`, by row id. */
  expandedRowIds?: Readonly<Record<string, boolean>>;
  /**
   * Classes merged onto the 12px bordered frame around the grid — e.g.
   * `rounded-t-none` for a table hung under its own title box.
   */
  frameClassName?: string;
  /**
   * Whole-row click handler. Fires only when the click lands outside interactive
   * descendants (buttons, links, inputs) — cells with their own click behavior
   * are still isolated. Useful for master-detail navigation.
   */
  onRowClick?: (row: TData) => void;
  /** Content rendered between the toolbar and the table body (e.g. a caption). */
  renderBeforeBody?: React.ReactNode;
  /**
   * When set, replaces the table/spreadsheet body with this node while keeping
   * the toolbar visible — used to swap in an alternate view (e.g. a calendar)
   * without losing access to Table Settings.
   */
  bodyOverride?: React.ReactNode;
  /**
   * Replaces the generic "No results." line when the table has no rows — for
   * embedded sections, which want to say what is missing in their own terms.
   */
  emptyState?: React.ReactNode;
  /** Extra settings pinned to the top of the Table Settings menu. */
  renderSettingsExtra?: React.ReactNode;
  /**
   * More mode switches right under the built-in Spreadsheet / Highlight
   * updates ones (`<TableViewToggle inline />` rows).
   */
  settingsModeToggles?: React.ReactNode;
  /**
   * The spreadsheet view's on/off from outside instead of this table's stored
   * flag (`enableSpreadsheet` still gates it) — for a board whose sheet turns
   * another mode off, e.g. the Live Board's Merged Board.
   */
  spreadsheetControl?: { enabled: boolean; onChange: (enabled: boolean) => void };
  /**
   * Consumer pages of Table Settings ("Label ›" rows under Columns visibility
   * that slide open like it) — for settings too tall for a switch row, e.g.
   * Live Board's drag-to-reorder "Status order". See `TableSettingsPage`.
   */
  settingsPages?: readonly TableSettingsPage[];
  /**
   * Hide the grid-only settings (Table size / Borders) in Table Settings —
   * for when an alternate view is active and those settings don't apply.
   */
  hideTableViewSettings?: boolean;
  /**
   * Hide the Table Settings (gear) button entirely — e.g. when an alternate view
   * (Kanban) is active and column/grid settings don't apply.
   */
  hideViewOptions?: boolean;
  /**
   * Expose the "Spreadsheet" switch in Table Settings. When the user enables it,
   * the body is rendered through `@jspreadsheet-ce/react` instead of the native
   * grid, reusing the same datasource, columns and rows. Persisted per `tableId`.
   */
  enableSpreadsheet?: boolean;
  /**
   * Expose the "Highlight updates" switch in Table Settings and arm the
   * realtime-update highlights (`CellUpdateFlash` / `RowUpdateStripe`) the
   * consumer renders in its cells/row overlay. ON until the user turns it
   * off; persisted per `tableId`.
   */
  enableUpdateFlash?: boolean;
  /**
   * Quiet period for the update highlights: pass the datasource's `isFetching`
   * so refetch-driven reconciliation (an invalidate, a reconnect, a page
   * append) absorbs its diffs silently instead of flashing rows nobody
   * touched — a highlight should mean "changed under you via WS", not "the
   * cache caught up with the server". Held for a moment past the fetch, since
   * fresh data and `isFetching: false` arrive in the same render.
   */
  updateFlashQuiet?: boolean;
  /**
   * Spreadsheet mode only: group consecutive rows by this column's value and
   * draw a band row carrying the group's name above each run — the shape the
   * dispatch boards are kept in outside the app (Google Sheets). Rows are
   * reordered so every group is contiguous, in first-seen order.
   */
  spreadsheetGroupByColumnId?: string;
  /**
   * Grid mode: fold the rows into collapsible groups, one per distinct value
   * of this column — a "Name (count)" header with a chevron above each run,
   * the way the dispatch boards read when grouped by dispatcher. Rows are
   * reordered so every group is contiguous (groups in first-seen order, rows
   * keeping their order inside one); the row model, selection, sorting and
   * pinning stay flat and untouched. Undefined = the flat body. Spreadsheet
   * mode groups on its own via `spreadsheetGroupByColumnId`.
   */
  groupByColumnId?: string;
  /**
   * Remember which groups the user folded, instead of unfolding everything the
   * next time the table mounts. Pass a stable identity for "this table, this
   * user, this company" — compose it with `usePreferenceScope`
   * (`entities/user`); `null`/omitted keeps the folds per instance.
   */
  rememberCollapsedGroupsAs?: string | null;
}

export function DataGridTable<TData extends RowData, TValue>({
  tableId,
  columns,
  data,
  getRowId,
  isLoading,
  virtualized = true,
  estimatedRowHeight = 52,
  fetchNextPage,
  hasNextPage,
  isFetchingNextPage,
  scrollFetchThresholdPx = 360,
  showToolbarSort = false,
  renderToolbarLeft,
  renderToolbarRight,
  sortUnsortedData,
  serverSorting,
  title,
  actions,
  renderToolbarEnd,
  exportButton = "toolbar",
  settingsButton = "toolbar",
  renderToolbarAfterSettings,
  enableSelection,
  initialSelectedRowIds,
  renderBulkActions,
  disableBulkActionsBar,
  onSelectionChange,
  hideSelectAll = false,
  scrollContainerRef,
  externalHorizontalScrollbar = false,
  onExport,
  onExportAll,
  exportQuery,
  exportRowCount,
  exportSelectionViaToolbar = false,
  isExportDisabled,
  exportLabel,
  bulkActions,
  enableUserColumnPinLeft = false,
  enableUserColumnPinRight = true,
  defaultShowHorizontalBorders,
  defaultShowVerticalBorders,
  renderToolbar,
  toolbarVariant,
  toolbarSortAlign,
  flushToolbar,
  unclippedToolbar,
  compactLayout = false,
  autoHeight = false,
  renderRowActions,
  renderRowOverlay,
  getRowClassName,
  renderExpandedRow,
  expandedRowIds,
  frameClassName,
  onRowClick,
  renderBeforeBody,
  bodyOverride,
  emptyState,
  renderSettingsExtra,
  settingsModeToggles,
  spreadsheetControl,
  settingsPages,
  hideTableViewSettings = false,
  hideViewOptions = false,
  enableSpreadsheet = false,
  enableUpdateFlash = false,
  updateFlashQuiet = false,
  spreadsheetGroupByColumnId,
  groupByColumnId,
  rememberCollapsedGroupsAs,
}: DataGridTableProps<TData, TValue>) {
  const storedSpreadsheet = useTableLayoutStore((s) => Boolean(s.tables[tableId]?.spreadsheet));
  const spreadsheetActive = Boolean(
    enableSpreadsheet && (spreadsheetControl ? spreadsheetControl.enabled : storedSpreadsheet),
  );
  const spreadsheetWordWrap = useTableLayoutStore((s) =>
    Boolean(s.tables[tableId]?.spreadsheetWordWrap),
  );
  // Unset = "left" (the component default) — matching the native grid.
  const spreadsheetAlign = useTableLayoutStore((s) => s.tables[tableId]?.spreadsheetAlign);
  const spreadsheetUppercase = useTableLayoutStore((s) =>
    Boolean(s.tables[tableId]?.spreadsheetUppercase),
  );
  // Unset = ON: the switch exists to opt out, not in.
  const updateFlashActive = useTableLayoutStore((s) =>
    Boolean(enableUpdateFlash && (s.tables[tableId]?.updateFlash ?? true)),
  );
  // While quiet (fetching + a trailing beat), signal changes are absorbed
  // silently — see `updateFlashQuiet`'s docstring.
  const updateFlashQuietHeld = useTrailingTrue(updateFlashQuiet, 400);
  const setTableConfig = useTableLayoutStore((s) => s.setTableConfig);
  const state = useDataGridTableState<TData, TValue>({
    tableId,
    columns,
    data,
    getRowId,
    virtualized: Boolean(virtualized && !isLoading),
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
    rememberCollapsedGroupsAs,
  });

  const infiniteSelectAll = Boolean(enableSelection && fetchNextPage);

  const { gridTemplateColumns } = useDataGridColumnLayout(state.table, state.columnSizing);

  // Opt-in by column definition: a table only grows a totals row if one of its
  // *visible* columns declares `footer`. Keeps every existing grid unchanged,
  // and hiding the only column with a total hides the row rather than leaving
  // an empty band.
  const hasColumnFooter = state.table
    .getVisibleLeafColumns()
    .some((column) => column.columnDef.footer != null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = state.columnOrder.indexOf(active.id as string);
    const newIndex = state.columnOrder.indexOf(over.id as string);
    if (oldIndex === -1 || newIndex === -1) return;
    const moved = arrayMove(state.columnOrder, oldIndex, newIndex);
    state.table.setColumnOrder(moved);
  };

  const columnDnDGridRootRef = React.useRef<HTMLDivElement>(null);

  const resolvedToolbarVariant: DataTableToolbarVariant =
    toolbarVariant ?? (renderToolbar != null ? "bar" : "standalone");

  const resolvedRenderBulkActions = React.useMemo(() => {
    if (renderBulkActions) return renderBulkActions;
    if (onExport || onExportAll || bulkActions) {
      // eslint-disable-next-line react/display-name
      return (selected: TData[]) => {
        const resolvedActions =
          typeof bulkActions === "function" ? bulkActions(selected) : bulkActions;
        const filterRecord = buildColumnFilterRecord(state.table);
        return (
          <BulkActionsDropdown
            selectedCount={selected.length}
            onClearSelection={() => state.table.resetRowSelection()}
            onExport={
              onExport && !exportSelectionViaToolbar
                ? () => onExport(selected, filterRecord)
                : undefined
            }
            isExportDisabled={isExportDisabled}
            customActions={resolvedActions}
          />
        );
      };
    }
    return undefined;
  }, [
    renderBulkActions,
    onExport,
    onExportAll,
    exportSelectionViaToolbar,
    isExportDisabled,
    bulkActions,
    state.table,
  ]);

  const { scrollRef } = state;
  const unbindWheel = React.useRef<(() => void) | null>(null);
  // The body's scroll container: the empty state pins itself to its visible
  // width (measured there, see `DataGridEmptyBody`), not to the grid's full
  // column width (which scrolls sideways on a narrow screen).
  const [scrollNode, setScrollNodeState] = React.useState<HTMLDivElement | null>(null);
  const setScrollNode = React.useCallback(
    (node: HTMLDivElement | null) => {
      scrollRef.current = node;
      setScrollNodeState(node);
      scrollContainerRef?.(node);
      unbindWheel.current?.();
      unbindWheel.current =
        node && externalHorizontalScrollbar ? forwardHorizontalWheel(node) : null;
    },
    [scrollRef, scrollContainerRef, externalHorizontalScrollbar],
  );

  const rowSelection = state.table.store.state.rowSelection;
  React.useEffect(() => {
    onSelectionChange?.(Object.keys(rowSelection));
  }, [onSelectionChange, rowSelection]);
  // The one Export: which export the toolbar button runs (selection or board),
  // its badge, title and click — see `useToolbarExport`.
  const toolbarExportControl = useToolbarExport({
    table: state.table,
    rowSelection,
    selectsWholeBoard: state.selectionIncludesFutureFetches,
    setSelectsWholeBoard: state.setSelectionIncludesFutureFetches,
    onExport,
    onExportAll,
    exportQuery,
    exportRowCount,
    exportSelectionViaToolbar,
    isExportDisabled,
  });

  const resolvedToolbarEnd = React.useMemo(() => {
    if (!toolbarExportControl || exportButton === "custom") return renderToolbarEnd;
    return (
      <>
        {/* Export sits after the table's own filters — Figma orders the toolbar
            filters → export → settings. */}
        {renderToolbarEnd}
        <TableExportIconButton
          disabled={toolbarExportControl.disabled}
          label={exportLabel}
          badgeCount={toolbarExportControl.badgeCount}
          title={toolbarExportControl.title}
          onClick={toolbarExportControl.onClick}
          className={
            toolbarVariant === "bar" && !exportLabel
              ? "size-9 rounded-[10px] shadow-none"
              : toolbarVariant === "bar"
                ? "h-9 rounded-[10px] shadow-none"
                : undefined
          }
        />
      </>
    );
  }, [toolbarExportControl, exportButton, exportLabel, renderToolbarEnd, toolbarVariant]);

  const resolvedRenderRight = React.useMemo(
    () =>
      renderToolbarRight
        ? (table: TanstackTable<TData>, { settingsMenu }: { settingsMenu: React.ReactNode }) =>
            renderToolbarRight(table, { exportControl: toolbarExportControl, settingsMenu })
        : undefined,
    [renderToolbarRight, toolbarExportControl],
  );

  const toolbar = (
    <DataTableToolbar
      table={state.table}
      tableId={tableId}
      title={title}
      density={state.density}
      showHorizontalBorders={state.showHorizontalBorders}
      showVerticalBorders={state.showVerticalBorders}
      enableDensityControl
      enableSpreadsheetToggle={enableSpreadsheet}
      enableUpdateFlashToggle={enableUpdateFlash}
      actions={actions}
      showSort={showToolbarSort}
      renderLeft={renderToolbarLeft}
      renderRight={resolvedRenderRight}
      settingsButton={settingsButton}
      renderBulkActions={resolvedRenderBulkActions}
      // Toolbar-export tables lose the bar only when export was all it held;
      // a table with bulk actions of its own keeps its menu (minus Export).
      disableBulkActionsBar={
        disableBulkActionsBar || (exportSelectionViaToolbar && !renderBulkActions && !bulkActions)
      }
      renderToolbarEnd={resolvedToolbarEnd}
      renderAfterViewOptions={renderToolbarAfterSettings}
      renderSettingsExtra={renderSettingsExtra}
      settingsModeToggles={settingsModeToggles}
      spreadsheetControl={spreadsheetControl}
      settingsPages={settingsPages}
      hideTableViewSettings={hideTableViewSettings}
      hideViewOptions={hideViewOptions}
      variant={resolvedToolbarVariant}
      sortAlign={toolbarSortAlign}
      flush={flushToolbar}
      unclipped={unclippedToolbar}
    />
  );

  // `flex-1` fills the available height; `flex-initial` (flex: 0 1 auto) sizes the
  // grid to its content so few rows don't stretch the page, while still shrinking
  // and scrolling once rows exceed the available space.
  const growClass = autoHeight ? "flex-initial" : "flex-1";

  // An uncapped `autoHeight` table never scrolls itself, so the onScroll-based
  // loader can't fire — the sentinel watches the viewport instead. `resetKey`
  // (the loaded row count) re-arms it, so pages chain while each fetch actually
  // grows the data, but a FAILING page can't loop: the count doesn't change, so
  // the sentinel stays disarmed until the user scrolls it out and back in.
  const infiniteSentinel =
    autoHeight && fetchNextPage && hasNextPage ? (
      <InfiniteScrollSentinel
        onVisible={fetchNextPage}
        disabled={Boolean(isFetchingNextPage)}
        resetKey={data.length}
      />
    ) : null;

  return (
    // The provider spans both bodies: grid cells directly, spreadsheet cells
    // through their portals (portals keep the React tree, so context flows).
    <UpdateFlashProvider value={updateFlashActive && !updateFlashQuietHeld}>
      <div
        className={
          compactLayout
            ? `flex min-h-0 w-full ${growClass} flex-col gap-1`
            : `mt-2 flex min-h-0 w-full ${growClass} flex-col gap-2`
        }
      >
        {renderToolbar ? renderToolbar(toolbar) : toolbar}

        {renderBeforeBody}

        {bodyOverride != null ? (
          bodyOverride
        ) : spreadsheetActive ? (
          <div
            className={
              compactLayout
                ? "flex min-h-0 flex-1 flex-col overflow-hidden"
                : "mt-3 flex min-h-0 flex-1 flex-col overflow-hidden"
            }
          >
            {/*
            jspreadsheet builds its DOM in an effect; a build/render crash there
            (or a chunk that fails to load) would otherwise take the whole table
            down. The fallback hands the user the native grid — the same switch
            as the Table Settings toggle, so the branch below unmounts and the
            data stays on screen (F067).
          */}
            <ReportingBoundary
              name="data-grid-spreadsheet"
              tags={{ surface: "spreadsheet", table_id: tableId }}
              fallback={
                <CompactErrorFallback
                  message="Spreadsheet view failed to load"
                  retryLabel="Switch to table view"
                  onRetry={() => setTableConfig(tableId, { spreadsheet: false })}
                  className="m-3"
                />
              }
            >
              <React.Suspense fallback={<DataGridSpreadsheetSkeleton table={state.table} />}>
                {isLoading ? (
                  // The sheet cannot render its own loading state (jspreadsheet
                  // owns the DOM once mounted), so the skeleton stands in for
                  // it — the same treatment the grid body gets.
                  <DataGridSpreadsheetSkeleton table={state.table} />
                ) : (
                  <DataGridSpreadsheet
                    table={state.table as unknown as TanstackTable<RowData>}
                    groupByColumnId={spreadsheetGroupByColumnId}
                    fetchNextPage={fetchNextPage}
                    hasNextPage={hasNextPage}
                    isFetchingNextPage={isFetchingNextPage}
                    scrollFetchThresholdPx={scrollFetchThresholdPx}
                    getRowClassName={
                      getRowClassName as ((row: unknown) => string | undefined) | undefined
                    }
                    wordWrap={spreadsheetWordWrap}
                    align={spreadsheetAlign}
                    uppercase={spreadsheetUppercase}
                  />
                )}
              </React.Suspense>
            </ReportingBoundary>

            {isFetchingNextPage ? (
              <div className="flex items-center justify-center border-t py-2 text-xs text-muted-foreground">
                Loading more…
              </div>
            ) : null}
          </div>
        ) : (
          <div
            className={cn(
              // 12px table frame per the design system (`rounded-lg` is the 10px
              // control radius).
              compactLayout
                ? "flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border"
                : "mt-3 flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border",
              frameClassName,
            )}
          >
            <div
              ref={setScrollNode}
              // `overscroll-contain` on an x-scrollable body makes it a scroll
              // boundary for the wheel on BOTH axes (Chrome), which freezes the
              // page under the cursor. Full-height tables want that; embedded
              // `autoHeight` tables live inside a scrolling page and must chain.
              className={cn(
                "relative z-0 isolate min-h-0 flex-1",
                // External bar: sideways scrolling stays (programmatic, plus
                // `forwardHorizontalWheel`) — only the body's own bar goes.
                externalHorizontalScrollbar ? "overflow-x-hidden overflow-y-auto" : "overflow-auto",
                !autoHeight && "overscroll-contain",
              )}
              onScroll={state.handleScroll}
            >
              <DndContext
                id={`dnd-context-${tableId}`}
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <DataGridColumnDnDGridRootProvider gridRootRef={columnDnDGridRootRef}>
                  <DataGridDensityProvider density={state.density}>
                    <div
                      ref={columnDnDGridRootRef}
                      role="grid"
                      aria-label={title ? `${title} grid` : "Data grid"}
                      className="min-w-max"
                    >
                      {state.table.getHeaderGroups().map((hg) => (
                        <DataGridHeaderRow
                          key={hg.id}
                          headerGroup={hg}
                          gridTemplateColumns={gridTemplateColumns}
                          columnOrder={state.columnOrder}
                          tableId={tableId}
                          table={state.table}
                          tableData={state.tableData}
                          resolveRowId={state.resolveRowId}
                          infiniteSelectAll={infiniteSelectAll}
                          hideSelectAll={hideSelectAll}
                          showVerticalBorders={state.showVerticalBorders}
                          density={state.density}
                        />
                      ))}

                      <div role="rowgroup">
                        {isLoading ? (
                          <DataGridTableSkeleton
                            table={state.table}
                            gridTemplateColumns={gridTemplateColumns}
                            showHorizontalBorders={state.showHorizontalBorders}
                            showVerticalBorders={state.showVerticalBorders}
                            density={state.density}
                            enableSelection={Boolean(enableSelection)}
                            minRowHeightPx={state.rowHeightEstimate}
                          />
                        ) : (
                          <DataGridBody
                            tableId={tableId}
                            table={state.table}
                            rows={state.rows}
                            gridTemplateColumns={gridTemplateColumns}
                            virtualized={Boolean(virtualized)}
                            rowVirtualizer={state.rowVirtualizer}
                            enableSelection={Boolean(enableSelection)}
                            showHorizontalBorders={state.showHorizontalBorders}
                            showVerticalBorders={state.showVerticalBorders}
                            density={state.density}
                            pinLayoutKey={state.pinLayoutKey}
                            renderRowActions={renderRowActions}
                            renderRowOverlay={renderRowOverlay}
                            getRowClassName={getRowClassName}
                            renderExpandedRow={renderExpandedRow}
                            expandedRowIds={expandedRowIds}
                            onRowClick={onRowClick}
                            emptyState={emptyState}
                            scrollNode={scrollNode}
                            entries={state.visibleEntries}
                            collapsedGroups={state.collapsedGroups}
                            onToggleGroup={state.toggleGroup}
                          />
                        )}
                      </div>

                      {/* Totals row — only when a visible column declares `footer`. */}
                      {hasColumnFooter
                        ? state.table
                            .getFooterGroups()
                            .map((fg) => (
                              <DataGridFooterRow
                                key={fg.id}
                                footerGroup={fg}
                                gridTemplateColumns={gridTemplateColumns}
                                showVerticalBorders={state.showVerticalBorders}
                                density={state.density}
                              />
                            ))
                        : null}
                    </div>
                  </DataGridDensityProvider>
                </DataGridColumnDnDGridRootProvider>
              </DndContext>

              {infiniteSentinel}

              {isFetchingNextPage ? (
                <div className="flex items-center justify-center border-t py-2 text-xs text-muted-foreground">
                  Loading more…
                </div>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </UpdateFlashProvider>
  );
}
