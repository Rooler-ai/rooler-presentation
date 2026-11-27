"use client";

import * as React from "react";
import type { Column, Table, RowData } from "@/shared/ui/data-grid-table";
import { Button } from "@/shared/ui/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { renderTableColumnHeaderForMenu } from "@/shared/lib/table-column-header-menu";

export interface TableSortProps<TData extends RowData> {
  table?: Table<TData>;
  columns: Column<TData, unknown>[];
}

export function TableSort<TData extends RowData>({ table, columns }: TableSortProps<TData>) {
  const [open, setOpen] = React.useState(false);

  const sortableColumns = columns.filter((col) => {
    return col.columnDef.enableSorting !== false && col.id !== "actions";
  });

  const handleColumnClick = (column: Column<TData, unknown>) => {
    const currentSort = column.getIsSorted();

    if (!currentSort) {
      column.toggleSorting(false);
    } else if (currentSort === "asc") {
      column.toggleSorting(true);
    } else {
      column.clearSorting();
    }
  };

  const clearAllSorts = () => {
    sortableColumns.forEach((col) => {
      if (col.getIsSorted()) {
        col.clearSorting();
      }
    });
  };

  const activeSorts = sortableColumns.filter((col) => col.getIsSorted());

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <div className="flex items-center justify-center">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 cursor-pointer relative"
            title="Sort"
            aria-label="Sort"
          >
            <ArrowUpDown size={16} />
            {activeSorts.length > 0 && (
              <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-primary text-[10px] font-medium text-primary-foreground flex items-center justify-center">
                {activeSorts.length}
              </span>
            )}
          </Button>
        </div>
      </PopoverTrigger>
      <PopoverContent className="w-[280px] p-2" align="end">
        <div className="space-y-1">
          <div className="flex items-center justify-between px-2 py-1.5">
            <span className="text-sm font-medium text-muted-foreground">Sort by</span>
            {activeSorts.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearAllSorts}
                className="h-6 px-2 text-xs"
              >
                Clear all
              </Button>
            )}
          </div>
          {sortableColumns.map((column) => {
            const isSorted = column.getIsSorted();

            return (
              <div
                key={column.id}
                className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-accent cursor-pointer"
                onClick={() => handleColumnClick(column)}
              >
                <span className="text-sm flex-1">
                  {renderTableColumnHeaderForMenu(table, column)}
                </span>
                {isSorted && (
                  <span>
                    {isSorted === "asc" ? (
                      <ArrowUp className="h-3.5 w-3.5 text-primary" />
                    ) : (
                      <ArrowDown className="h-3.5 w-3.5 text-primary" />
                    )}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
