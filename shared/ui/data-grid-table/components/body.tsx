"use client";

import * as React from "react";
import type { Virtualizer } from "@tanstack/react-virtual";
import { flexRender } from "@tanstack/react-table";
import type { Cell, Row, Table as TanstackTable, RowData } from "../table-features";

import { Checkbox } from "@/shared/ui/components/checkbox";
import { type TableDensity } from "@/shared/lib/data-grid-density";
import { cn } from "@/shared/lib/cn";
import { useElementWidth } from "@/shared/hooks";

import { getDataGridColumnCellDnDStyle } from "../column-dnd-visual";
import {
  dataGridCellBase,
  dataGridDensityStyles,
  dataGridRowBase,
  dataGridStickyCellBase,
} from "../grid-styles";
import { DataGridGroupRow } from "./group-row";
import { groupedEntryKey, type GroupedEntry } from "./row-grouping";

// ---------------------- Optimized Cell ----------------------
interface DataGridCellProps<TData extends RowData> {
  cell: Cell<TData, unknown>;
  table: TanstackTable<TData>;
  tableId: string;
  enableSelection: boolean;
  showVerticalBorders: boolean;
  /** Snapshot for memo to catch selection changes without reading store inside comparator */
  rowIsSelected: boolean;
  pinLayoutKey: string;
  density: TableDensity;
}

const DataGridCellInner = <TData extends RowData>({
  cell,
  table,
  tableId,
  enableSelection,
  showVerticalBorders,
  rowIsSelected,
  density,
}: DataGridCellProps<TData>) => {
  const densityStyles = dataGridDensityStyles[density];
  const isSelect = cell.column.id === "select";
  const stickyEnd = table.options.meta?.stickyEndByColumnId?.[cell.column.id];
  const stickyStart =
    stickyEnd == null ? table.options.meta?.stickyStartByColumnId?.[cell.column.id] : undefined;

  const selectSticky = isSelect && Boolean(enableSelection);
  const isSticky = Boolean(stickyEnd || stickyStart || selectSticky);

  if (isSelect) {
    const rowSelectId = `${tableId}-select-row-${cell.row.id}`;
    return (
      <div
        role="cell"
        style={{ position: "sticky", left: 0, zIndex: 20 }}
        className={cn(
          dataGridStickyCellBase,
          "flex items-center justify-center px-0",
          densityStyles.bodySelectCell,
          showVerticalBorders && "border-r border-border",
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <label
          htmlFor={rowSelectId}
          className={cn(
            "inline-flex cursor-pointer items-center justify-center rounded-md",
            densityStyles.bodySelectControl,
          )}
        >
          <Checkbox
            id={rowSelectId}
            checked={rowIsSelected}
            onCheckedChange={(value) => cell.row.toggleSelected(value === true)}
            aria-label="Select row"
            className="size-4 cursor-pointer"
          />
        </label>
      </div>
    );
  }

  const dndCellStyle = getDataGridColumnCellDnDStyle(cell.column.id);
  const pinRightColumn = cell.column.columnDef.meta?.pinRight === true;
  // `meta.flush`: the cell's content fills it edge to edge (its own inner grid).
  const flush = cell.column.columnDef.meta?.flush === true;

  return (
    <div
      role="cell"
      style={{
        ...(stickyEnd
          ? {
              position: "sticky",
              right: stickyEnd.offsetRight,
              zIndex: stickyEnd.zIndex ?? 10,
            }
          : stickyStart
            ? {
                position: "sticky",
                left: stickyStart.offsetLeft,
                zIndex: stickyStart.zIndex ?? 10,
              }
            : {}),
        ...dndCellStyle,
      }}
      className={cn(
        dataGridCellBase,
        densityStyles.bodyCell,
        densityStyles.bodyText,
        densityStyles.bodyControls,
        pinRightColumn && "justify-center",
        flush && "items-stretch !p-0",
        !isSticky && "truncate whitespace-nowrap overflow-hidden",
        // A `grow` track is `minmax(size, 1fr)` inside a max-content row: without
        // this a long value sizes the track to its full text and pushes the
        // columns after it off the table, instead of taking only the leftover.
        cell.column.columnDef.meta?.grow === true && "contain-inline-size",
        isSticky && dataGridStickyCellBase,
        showVerticalBorders && !stickyEnd && "border-r border-border",
        showVerticalBorders && stickyEnd && pinRightColumn && "border-r border-border",
        showVerticalBorders &&
          stickyEnd &&
          pinRightColumn &&
          stickyEnd.leadingBorder &&
          "border-l border-border",
        showVerticalBorders &&
          stickyEnd &&
          !pinRightColumn &&
          stickyEnd.leadingBorder &&
          "relative before:absolute before:inset-y-0 before:left-0 before:w-px before:bg-border",
        showVerticalBorders &&
          stickyEnd &&
          !pinRightColumn &&
          Boolean(stickyEnd.dividerAfter) &&
          "relative after:absolute after:inset-y-0 after:right-0 after:w-px after:bg-border",
      )}
    >
      {flexRender(cell.column.columnDef.cell, cell.getContext())}
    </div>
  );
};

const DataGridCell = React.memo(DataGridCellInner, (prev, next) => {
  // Optimization: skip re-render if object identity and state haven't changed
  // pinLayoutKey and getSize are CRITICAL for sticky/pinning to update when columns change
  return (
    prev.rowIsSelected === next.rowIsSelected &&
    prev.cell.column.id === next.cell.column.id &&
    // Column defs are compared by IDENTITY: cell renderers close over external
    // data (e.g. a lazily-loaded progress map) — when a table rebuilds its
    // columns, the cells must re-render even though the row data is unchanged.
    // Tables memoize their column arrays, so this stays referentially stable
    // between data-only updates.
    prev.cell.column.columnDef === next.cell.column.columnDef &&
    prev.cell.row.original === next.cell.row.original &&
    prev.showVerticalBorders === next.showVerticalBorders &&
    prev.pinLayoutKey === next.pinLayoutKey &&
    prev.cell.column.getSize() === next.cell.column.getSize() &&
    prev.density === next.density
  );
}) as typeof DataGridCellInner;

// ---------------------- Optimized Row ----------------------
interface DataGridRowProps<TData extends RowData> {
  row: Row<TData>;
  index: number;
  /** Last data row — drop its bottom border so it doesn't double the container border. */
  isLast: boolean;
  isSelected: boolean;
  table: TanstackTable<TData>;
  tableId: string;
  gridTemplateColumns: string;
  enableSelection: boolean;
  showHorizontalBorders: boolean;
  showVerticalBorders: boolean;
  pinLayoutKey: string;
  density: TableDensity;
  renderRowActions?: (row: TData) => React.ReactNode;
  /** Full-row overlay (e.g. a pending-approval decision) — returns non-null
   * only for the rows that need it, so most rows pay nothing for the prop. */
  renderRowOverlay?: (row: TData) => React.ReactNode;
  /** Extra class names driven by the row's own data (e.g. a route-deviation
   * highlight) — merged onto the row's base classes. */
  getRowClassName?: (row: TData) => string | undefined;
  /** `DataGridTable renderExpandedRow` — the panel under an open row. */
  renderExpandedRow?: (row: TData) => React.ReactNode;
  expandedRowIds?: Readonly<Record<string, boolean>>;
  measureElement?: (el: HTMLElement | null) => void;
  /** Clicking anywhere on the row (except interactive cells) fires this. */
  onRowClick?: (row: TData) => void;
}

const DataGridRow = <TData extends RowData>({
  row,
  index,
  isLast,
  isSelected,
  table,
  tableId,
  gridTemplateColumns,
  enableSelection,
  showHorizontalBorders,
  showVerticalBorders,
  pinLayoutKey,
  density,
  renderRowActions,
  renderRowOverlay,
  getRowClassName,
  renderExpandedRow,
  expandedRowIds,
  measureElement,
  onRowClick,
}: DataGridRowProps<TData>) => {
  const rowActions = renderRowActions?.(row.original);
  const panel =
    renderExpandedRow && expandedRowIds?.[row.id] ? renderExpandedRow(row.original) : null;
  const rowOverlay = renderRowOverlay?.(row.original);
  const extraRowClassName = getRowClassName?.(row.original);
  const clickable = Boolean(onRowClick);
  const handleClick = clickable
    ? (event: React.MouseEvent<HTMLDivElement>) => {
        // Only fire when the click didn't land on an interactive descendant
        // (buttons, links, inputs). Cells that need to swallow the event should
        // stop propagation themselves.
        const target = event.target as HTMLElement;
        if (target.closest("button, a, input, textarea, select, [role='menuitem']")) return;
        onRowClick?.(row.original);
      }
    : undefined;
  return (
    <div
      role="row"
      ref={measureElement}
      data-index={index}
      data-state={isSelected && "selected"}
      onClick={handleClick}
      className={cn(
        dataGridRowBase,
        "grid",
        showHorizontalBorders && "border-border",
        isLast && "border-b-0",
        (rowActions != null || rowOverlay != null) && "relative",
        clickable && "cursor-pointer hover:bg-muted/50",
        extraRowClassName,
      )}
      style={{ gridTemplateColumns }}
    >
      {row.getVisibleCells().map((cell) => (
        <DataGridCell
          key={cell.id}
          cell={cell}
          table={table}
          tableId={tableId}
          enableSelection={enableSelection}
          showVerticalBorders={showVerticalBorders}
          rowIsSelected={isSelected}
          pinLayoutKey={pinLayoutKey}
          density={density}
        />
      ))}
      {rowActions != null ? (
        <div className="absolute inset-y-0 right-0 z-10 flex items-center gap-0.5 bg-background pl-6 pr-2 [mask-image:linear-gradient(to_right,transparent,black_1.5rem)] group-hover:bg-muted">
          {rowActions}
        </div>
      ) : null}
      {rowOverlay}
      {panel != null ? (
        // Its own grid line across every column; the row's hover tint stays off
        // it, and a click in it stays in it (the row's click would toggle it
        // shut). `contain: inline-size` keeps its text from widening the
        // columns — it takes the width the columns make and wraps inside it.
        <div
          role="cell"
          data-row-panel
          onClick={(event) => event.stopPropagation()}
          className="min-w-0 cursor-auto bg-surface [contain:inline-size]"
          style={{ gridColumn: "1 / -1" }}
        >
          {panel}
        </div>
      ) : null}
    </div>
  );
};

// ---------------------- Body ----------------------
export type DataGridBodyProps<TData extends RowData> = {
  tableId: string;
  table: TanstackTable<TData>;
  rows: Row<TData>[];
  gridTemplateColumns: string;
  virtualized: boolean;
  rowVirtualizer: Virtualizer<HTMLDivElement, Element>;
  enableSelection: boolean;
  showHorizontalBorders: boolean;
  showVerticalBorders: boolean;
  density: TableDensity;
  pinLayoutKey: string;
  renderRowActions?: (row: TData) => React.ReactNode;
  renderRowOverlay?: (row: TData) => React.ReactNode;
  getRowClassName?: (row: TData) => string | undefined;
  renderExpandedRow?: (row: TData) => React.ReactNode;
  expandedRowIds?: Readonly<Record<string, boolean>>;
  onRowClick?: (row: TData) => void;
  /** Replaces the generic "No results." line when the table has no rows. */
  emptyState?: React.ReactNode;
  /**
   * The scroll container: the empty state takes exactly its visible width and
   * sticks to the left edge, so its text is centred on the screen even when
   * the columns are wider than the screen and the body scrolls sideways.
   */
  scrollNode?: HTMLElement | null;
  /**
   * Grid grouping (`DataGridTable groupByColumnId`): the lines to draw instead
   * of a flat `rows` — one header per group, then the rows of every group that
   * isn't folded (see `row-grouping.ts`). Undefined = the flat body, untouched.
   */
  entries?: GroupedEntry<TData>[];
  /** Labels of the folded groups (`entries` already omits their rows). */
  collapsedGroups?: Readonly<Record<string, boolean>>;
  onToggleGroup?: (label: string) => void;
};

/**
 * The "no rows" line. It measures the scroll container itself: the width is
 * state only here, so a resizing page (a sidebar sliding open) re-renders this
 * line — and only while it shows — instead of the whole grid on every frame.
 */
function DataGridEmptyBody({
  scrollNode,
  children,
}: {
  scrollNode?: HTMLElement | null;
  children?: React.ReactNode;
}) {
  const viewportWidth = useElementWidth(scrollNode ?? null);
  return (
    <div
      className="sticky left-0 p-6 text-center text-sm text-muted-foreground"
      style={viewportWidth ? { width: viewportWidth } : undefined}
    >
      {children ?? "No results."}
    </div>
  );
}

export function DataGridBody<TData extends RowData>({
  tableId,
  table,
  rows,
  gridTemplateColumns,
  virtualized,
  rowVirtualizer,
  enableSelection,
  showHorizontalBorders,
  showVerticalBorders,
  density,
  pinLayoutKey,
  renderRowActions,
  renderRowOverlay,
  getRowClassName,
  renderExpandedRow,
  expandedRowIds,
  onRowClick,
  emptyState,
  scrollNode,
  entries,
  collapsedGroups,
  onToggleGroup,
}: DataGridBodyProps<TData>) {
  if (!rows.length) {
    return <DataGridEmptyBody scrollNode={scrollNode}>{emptyState}</DataGridEmptyBody>;
  }

  if (entries) {
    return (
      <DataGridGroupedBody
        entries={entries}
        collapsedGroups={collapsedGroups}
        onToggleGroup={onToggleGroup}
        tableId={tableId}
        table={table}
        gridTemplateColumns={gridTemplateColumns}
        virtualized={virtualized}
        rowVirtualizer={rowVirtualizer}
        enableSelection={enableSelection}
        showHorizontalBorders={showHorizontalBorders}
        showVerticalBorders={showVerticalBorders}
        density={density}
        pinLayoutKey={pinLayoutKey}
        renderRowActions={renderRowActions}
        renderRowOverlay={renderRowOverlay}
        getRowClassName={getRowClassName}
        renderExpandedRow={renderExpandedRow}
        expandedRowIds={expandedRowIds}
        onRowClick={onRowClick}
      />
    );
  }

  if (!virtualized) {
    return (
      <>
        {rows.map((row, i) => (
          <DataGridRow
            key={row.id}
            row={row}
            index={i}
            isLast={i === rows.length - 1}
            isSelected={row.getIsSelected()}
            table={table}
            tableId={tableId}
            gridTemplateColumns={gridTemplateColumns}
            enableSelection={enableSelection}
            showHorizontalBorders={showHorizontalBorders}
            showVerticalBorders={showVerticalBorders}
            pinLayoutKey={pinLayoutKey}
            density={density}
            renderRowActions={renderRowActions}
            renderRowOverlay={renderRowOverlay}
            getRowClassName={getRowClassName}
            renderExpandedRow={renderExpandedRow}
            expandedRowIds={expandedRowIds}
            onRowClick={onRowClick}
          />
        ))}
      </>
    );
  }

  const virtualRows = rowVirtualizer.getVirtualItems();
  const firstV = virtualRows[0];
  const lastV = virtualRows[virtualRows.length - 1];
  const paddingTop = firstV ? firstV.start : 0;
  const paddingBottom = firstV && lastV ? rowVirtualizer.getTotalSize() - lastV.end : 0;

  return (
    <>
      {paddingTop > 0 ? <div style={{ height: paddingTop }} aria-hidden /> : null}
      {virtualRows.map((vRow) => {
        const row = rows[vRow.index];
        if (!row) return null;
        return (
          <DataGridRow
            key={row.id}
            row={row}
            index={vRow.index}
            isLast={vRow.index === rows.length - 1}
            isSelected={row.getIsSelected()}
            table={table}
            tableId={tableId}
            gridTemplateColumns={gridTemplateColumns}
            enableSelection={enableSelection}
            showHorizontalBorders={showHorizontalBorders}
            showVerticalBorders={showVerticalBorders}
            pinLayoutKey={pinLayoutKey}
            density={density}
            renderRowActions={renderRowActions}
            renderRowOverlay={renderRowOverlay}
            getRowClassName={getRowClassName}
            renderExpandedRow={renderExpandedRow}
            expandedRowIds={expandedRowIds}
            onRowClick={onRowClick}
            measureElement={rowVirtualizer.measureElement}
          />
        );
      })}
      {paddingBottom > 0 ? <div style={{ height: paddingBottom }} aria-hidden /> : null}
    </>
  );
}

// ---------------------- Grouped body ----------------------
/**
 * The body when `DataGridTable groupByColumnId` is set: draws `entries` — a
 * collapsible header per group, then that group's rows — through the same
 * `DataGridRow` as the flat body, so cells, selection, overlays and pinning
 * behave identically. The virtualizer counts these lines, headers included
 * (see `useDataGridTableState`).
 */
function DataGridGroupedBody<TData extends RowData>({
  entries,
  collapsedGroups,
  onToggleGroup,
  virtualized,
  rowVirtualizer,
  gridTemplateColumns,
  showHorizontalBorders,
  density,
  ...rowProps
}: Omit<DataGridBodyProps<TData>, "rows" | "emptyState" | "entries"> & {
  entries: GroupedEntry<TData>[];
}) {
  const renderEntry = (
    entry: GroupedEntry<TData>,
    index: number,
    measureElement?: (el: HTMLElement | null) => void,
  ) => {
    const isLast = index === entries.length - 1;
    if (entry.kind === "group") {
      return (
        <DataGridGroupRow
          key={groupedEntryKey(entry)}
          label={entry.label}
          count={entry.count}
          collapsed={collapsedGroups?.[entry.label] === true}
          index={index}
          isLast={isLast}
          gridTemplateColumns={gridTemplateColumns}
          showHorizontalBorders={showHorizontalBorders}
          density={density}
          onToggle={() => onToggleGroup?.(entry.label)}
          measureElement={measureElement}
        />
      );
    }
    const { row } = entry;
    return (
      <DataGridRow
        key={row.id}
        row={row}
        index={index}
        isLast={isLast}
        isSelected={row.getIsSelected()}
        gridTemplateColumns={gridTemplateColumns}
        showHorizontalBorders={showHorizontalBorders}
        density={density}
        measureElement={measureElement}
        {...rowProps}
      />
    );
  };

  if (!virtualized) {
    return <>{entries.map((entry, i) => renderEntry(entry, i))}</>;
  }

  const virtualRows = rowVirtualizer.getVirtualItems();
  const firstV = virtualRows[0];
  const lastV = virtualRows[virtualRows.length - 1];
  const paddingTop = firstV ? firstV.start : 0;
  const paddingBottom = firstV && lastV ? rowVirtualizer.getTotalSize() - lastV.end : 0;

  return (
    <>
      {paddingTop > 0 ? <div style={{ height: paddingTop }} aria-hidden /> : null}
      {virtualRows.map((vRow) => {
        const entry = entries[vRow.index];
        return entry ? renderEntry(entry, vRow.index, rowVirtualizer.measureElement) : null;
      })}
      {paddingBottom > 0 ? <div style={{ height: paddingBottom }} aria-hidden /> : null}
    </>
  );
}
