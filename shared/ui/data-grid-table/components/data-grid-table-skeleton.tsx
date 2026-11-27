"use client";

import * as React from "react";
import type { Column, Table as TanstackTable, RowData } from "../table-features";

import { Skeleton } from "@/shared/ui/components/skeleton";
import { type TableDensity } from "@/shared/lib/data-grid-density";
import { cn } from "@/shared/lib/cn";

import { getDataGridColumnCellDnDStyle } from "../column-dnd-visual";
import {
  dataGridCellBase,
  dataGridDensityStyles,
  dataGridRowBase,
  dataGridStickyCellBase,
} from "../grid-styles";

const DEFAULT_SKELETON_ROWS = 10;

const skeletonBarWidths = [
  "w-[72%]",
  "w-[55%]",
  "w-[88%]",
  "w-[40%]",
  "w-[64%]",
  "w-[92%]",
  "w-[48%]",
  "w-[76%]",
] as const;

type DataGridTableSkeletonCellProps<TData extends RowData> = {
  column: Column<TData, unknown>;
  table: TanstackTable<TData>;
  enableSelection: boolean;
  showVerticalBorders: boolean;
  density: TableDensity;
  rowIndex: number;
  barWidthClass: string;
};

const DataGridTableSkeletonCell = <TData extends RowData>({
  column,
  table,
  enableSelection,
  showVerticalBorders,
  density,
  rowIndex,
  barWidthClass,
}: DataGridTableSkeletonCellProps<TData>) => {
  const densityStyles = dataGridDensityStyles[density];
  const isSelect = column.id === "select";
  const stickyEnd = table.options.meta?.stickyEndByColumnId?.[column.id];
  const stickyStart =
    stickyEnd == null ? table.options.meta?.stickyStartByColumnId?.[column.id] : undefined;
  const selectSticky = isSelect && enableSelection;
  const isSticky = Boolean(stickyEnd || stickyStart || selectSticky);
  const pinRightColumn = column.columnDef.meta?.pinRight === true;

  if (isSelect && enableSelection) {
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
      >
        <Skeleton className="size-5 self-center shrink-0 rounded-[4px]" aria-hidden />
      </div>
    );
  }

  const dndCellStyle = getDataGridColumnCellDnDStyle(column.id);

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
        !isSticky && "truncate whitespace-nowrap overflow-hidden",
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
          stickyEnd.leadingBorder !== false &&
          "relative before:absolute before:inset-y-0 before:left-0 before:w-px before:bg-border",
        showVerticalBorders &&
          stickyEnd &&
          !pinRightColumn &&
          Boolean(stickyEnd.dividerAfter) &&
          "relative after:absolute after:inset-y-0 after:right-0 after:w-px after:bg-border",
      )}
    >
      {column.columnDef.meta?.skeleton ? (
        column.columnDef.meta.skeleton(rowIndex)
      ) : (
        <Skeleton
          className={cn(densityStyles.skeletonBodyBar, "max-w-full rounded-md", barWidthClass)}
          aria-hidden
        />
      )}
    </div>
  );
};

export type DataGridTableSkeletonProps<TData extends RowData> = {
  table: TanstackTable<TData>;
  gridTemplateColumns: string;
  showHorizontalBorders: boolean;
  showVerticalBorders: boolean;
  density: TableDensity;
  enableSelection: boolean;
  /** Совпадает с `estimateSize` виртуализатора — без скачка высоты строки при снятии loading. */
  minRowHeightPx: number;
  rowCount?: number;
};

export function DataGridTableSkeleton<TData extends RowData>({
  table,
  gridTemplateColumns,
  showHorizontalBorders,
  showVerticalBorders,
  density,
  enableSelection,
  minRowHeightPx,
  rowCount = DEFAULT_SKELETON_ROWS,
}: DataGridTableSkeletonProps<TData>) {
  const columns = table.getVisibleLeafColumns();
  const rows = Math.max(1, rowCount);

  return (
    <div role="status" aria-busy="true" aria-label="Loading table" className="min-w-0">
      {Array.from({ length: rows }, (_, rowIndex) => (
        <div
          key={rowIndex}
          role="row"
          className={cn(dataGridRowBase, "grid", showHorizontalBorders && "border-border")}
          style={{ gridTemplateColumns, minHeight: minRowHeightPx }}
        >
          {columns.map((column, colIndex) => (
            <DataGridTableSkeletonCell
              key={`${rowIndex}-${column.id}`}
              column={column}
              table={table}
              enableSelection={enableSelection}
              showVerticalBorders={showVerticalBorders}
              density={density}
              rowIndex={rowIndex}
              barWidthClass={skeletonBarWidths[(rowIndex + colIndex) % skeletonBarWidths.length]!}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
