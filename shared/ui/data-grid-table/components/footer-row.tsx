"use client";

import * as React from "react";
import type { HeaderGroup, RowData } from "../table-features";
import { flexRender } from "@tanstack/react-table";

import { type TableDensity } from "@/shared/lib/data-grid-density";
import { cn } from "@/shared/lib/cn";

import { dataGridDensityStyles, dataGridHeaderBase } from "../grid-styles";

export type DataGridFooterRowProps<TData extends RowData> = {
  footerGroup: HeaderGroup<TData>;
  gridTemplateColumns: string;
  showVerticalBorders: boolean;
  density: TableDensity;
};

/**
 * Totals row, pinned to the bottom of the grid.
 *
 * Driven by TanStack's native `footer` on `ColumnDef` — a column with no
 * `footer` renders an empty cell, and the whole row is skipped when no visible
 * column declares one (see `DataGridTable`), so existing tables are untouched.
 *
 * Styled off the header (same surface, same tracks) with the border on top, so
 * it reads as the closing bookend of the table rather than another data row.
 */
export function DataGridFooterRow<TData extends RowData>({
  footerGroup,
  gridTemplateColumns,
  showVerticalBorders,
  density,
}: DataGridFooterRowProps<TData>) {
  const densityStyles = dataGridDensityStyles[density];

  return (
    <div
      role="row"
      className={cn(
        "grid border-t border-border font-medium",
        dataGridHeaderBase,
        showVerticalBorders && "divide-x divide-border",
      )}
      style={{
        gridTemplateColumns,
        position: "sticky",
        bottom: 0,
        // Matches the header: below dialogs/sheets, above body sticky cells.
        zIndex: 25,
      }}
    >
      {footerGroup.headers.map((header) => (
        <div
          key={header.id}
          role="cell"
          className={cn(
            "flex min-w-0 items-center text-label",
            densityStyles.headerCell,
            densityStyles.headerTitle,
          )}
        >
          {header.isPlaceholder || !header.column.columnDef.footer
            ? null
            : flexRender(header.column.columnDef.footer, header.getContext())}
        </div>
      ))}
    </div>
  );
}
