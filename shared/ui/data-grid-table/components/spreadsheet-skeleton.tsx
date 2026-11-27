"use client";

import * as React from "react";
import type { Table as TanstackTable, RowData } from "../table-features";

import { cn } from "@/shared/lib/cn";
import { Skeleton } from "@/shared/ui/components/skeleton";

import {
  SPREADSHEET_COL_WIDTH,
  SPREADSHEET_ROW_HEIGHT,
  SKELETON_BAR_WIDTHS,
} from "./spreadsheet-metrics";

const SKELETON_ROWS = 12;

/**
 * Loading state for spreadsheet mode. The sheet itself cannot show one — it is
 * lazy-loaded and, once mounted, jspreadsheet owns the DOM — so an empty grid
 * used to sit there until the rows arrived. This mirrors the sheet's geometry
 * (row height, per-column widths, the row-number gutter) closely enough that
 * the real sheet replaces it without the layout jumping.
 */
export function DataGridSpreadsheetSkeleton<TData extends RowData>({
  table,
}: {
  table: TanstackTable<TData>;
}) {
  const columns = table
    .getVisibleLeafColumns()
    .filter((column) => column.id !== "select")
    .map((column) => ({
      id: column.id,
      title:
        typeof column.columnDef.header === "string" && column.columnDef.header.trim()
          ? column.columnDef.header
          : column.id,
      width:
        column.columnDef.meta?.spreadsheetWidth ??
        (column.columnDef.meta?.spreadsheetCell === true
          ? column.getSize()
          : SPREADSHEET_COL_WIDTH),
    }));

  const cell = "shrink-0 border-r border-b border-line px-2";
  const rowStyle = { height: SPREADSHEET_ROW_HEIGHT } as const;

  return (
    <div
      className="min-h-0 w-full flex-1 overflow-hidden"
      aria-busy="true"
      aria-label="Loading spreadsheet"
    >
      {/* Header strip — jspreadsheet's own header is the same height. */}
      <div className="flex" style={rowStyle}>
        <div className={cn(cell, "w-[50px] bg-surface-secondary")} />
        {columns.map((column) => (
          <div
            key={column.id}
            className={cn(
              cell,
              "flex items-center overflow-hidden bg-surface-secondary text-[13px] text-label-secondary",
            )}
            style={{ width: column.width }}
          >
            <span className="truncate">{column.title}</span>
          </div>
        ))}
      </div>

      {Array.from({ length: SKELETON_ROWS }, (_, row) => (
        <div key={row} className="flex" style={rowStyle}>
          <div className={cn(cell, "w-[50px] bg-surface-secondary")} />
          {columns.map((column, index) => (
            <div
              key={column.id}
              className={cn(cell, "flex items-center")}
              style={{ width: column.width }}
            >
              <Skeleton
                className={cn(
                  "h-3 rounded-sm",
                  SKELETON_BAR_WIDTHS[(row + index) % SKELETON_BAR_WIDTHS.length],
                )}
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
