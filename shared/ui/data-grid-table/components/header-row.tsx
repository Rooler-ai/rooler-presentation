"use client";

import * as React from "react";
import { SortableContext, horizontalListSortingStrategy } from "@dnd-kit/sortable";
import type {
  HeaderGroup,
  Table as TanstackTable,
  RowData,
  RowSelectionState,
} from "../table-features";
import { flexRender } from "@tanstack/react-table";

import { Checkbox } from "@/shared/ui/components/checkbox";
import { type TableDensity } from "@/shared/lib/data-grid-density";
import { cn } from "@/shared/lib/cn";

import { dataGridDensityStyles, dataGridHeaderBase, dataGridHeaderRowShadow } from "../grid-styles";
import { DataGridHeaderCell } from "./header-cell";

export type DataGridHeaderRowProps<TData extends RowData> = {
  headerGroup: HeaderGroup<TData>;
  gridTemplateColumns: string;
  columnOrder: string[];
  tableId: string;

  table: TanstackTable<TData>;
  tableData: TData[];
  resolveRowId: (row: TData, index: number) => string;

  infiniteSelectAll: boolean;
  /** Keep the checkbox column's header cell, empty. */
  hideSelectAll?: boolean;
  showVerticalBorders: boolean;
  density: TableDensity;
};

export function DataGridHeaderRow<TData extends RowData>({
  headerGroup,
  gridTemplateColumns,
  columnOrder,
  tableId,
  table,
  tableData,
  resolveRowId,
  infiniteSelectAll,
  hideSelectAll = false,
  showVerticalBorders,
  density,
}: DataGridHeaderRowProps<TData>) {
  const densityStyles = dataGridDensityStyles[density];

  return (
    <div
      key={headerGroup.id}
      role="row"
      className={cn(
        "grid border-b border-border",
        // Paint the row itself, not just the cells — with few columns the grid is
        // wider than the defined tracks, and the leftover track on the right would
        // otherwise be transparent and let scrolling content show through the
        // sticky header.
        dataGridHeaderBase,
        showVerticalBorders && "divide-x divide-border",
        dataGridHeaderRowShadow,
      )}
      style={{
        gridTemplateColumns,
        position: "sticky",
        top: 0,
        // Below dialogs/sheets (z-50); above body sticky cells (≤20).
        zIndex: 25,
      }}
    >
      <SortableContext items={columnOrder} strategy={horizontalListSortingStrategy}>
        {headerGroup.headers.map((header) => {
          if (header.column.id === "select") {
            const rs = table.store.state.rowSelection;
            const allSelectedInfinite =
              infiniteSelectAll &&
              tableData.length > 0 &&
              tableData.every((row, i) => rs[resolveRowId(row, i)] === true);
            const someSelectedInfinite =
              infiniteSelectAll && tableData.some((row, i) => rs[resolveRowId(row, i)] === true);

            const checked = infiniteSelectAll
              ? allSelectedInfinite
                ? true
                : someSelectedInfinite
                  ? "indeterminate"
                  : false
              : table.getIsAllPageRowsSelected()
                ? true
                : table.getIsSomePageRowsSelected()
                  ? "indeterminate"
                  : false;

            const selectAllId = `${tableId}-select-all`;

            return (
              <div
                key={header.id}
                role="columnheader"
                style={{
                  position: "sticky",
                  top: 0,
                  left: 0,
                  zIndex: 26,
                }}
                className={cn(
                  dataGridHeaderBase,
                  "relative whitespace-nowrap p-0 flex items-center justify-center h-full",
                  densityStyles.headerSelectCell,
                )}
              >
                {hideSelectAll ? null : (
                  <label
                    htmlFor={selectAllId}
                    className={cn(
                      "inline-flex cursor-pointer items-center justify-center rounded-md",
                      densityStyles.headerSelectControl,
                    )}
                  >
                    <Checkbox
                      id={selectAllId}
                      checked={checked}
                      onCheckedChange={(value) => {
                        if (infiniteSelectAll) {
                          if (value === true) {
                            table.options.meta?.setSelectionIncludesFutureFetches?.(true);
                            const next: RowSelectionState = {};
                            tableData.forEach((row, i) => {
                              next[resolveRowId(row, i)] = true;
                            });
                            table.setRowSelection(next);
                          } else {
                            table.options.meta?.setSelectionIncludesFutureFetches?.(false);
                            table.setRowSelection({});
                          }
                          return;
                        }
                        table.toggleAllPageRowsSelected(value === true);
                      }}
                      aria-label="Select all"
                      className="size-4  cursor-pointer"
                    />
                  </label>
                )}
              </div>
            );
          }

          return (
            <DataGridHeaderCell
              key={header.id}
              header={header}
              content={
                header.isPlaceholder
                  ? null
                  : flexRender(header.column.columnDef.header, header.getContext())
              }
              showVerticalBorders={showVerticalBorders}
              density={density}
            />
          );
        })}
      </SortableContext>
    </div>
  );
}
