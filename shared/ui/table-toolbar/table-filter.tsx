"use client";

import * as React from "react";
import type { Column, Table, RowData } from "@/shared/ui/data-grid-table";
import { Button } from "@/shared/ui/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Separator } from "@/shared/ui/components/separator";
import { ListFilter, Plus, X } from "lucide-react";

import { renderTableColumnHeaderForMenu } from "@/shared/lib/table-column-header-menu";

export interface FilterRule {
  id: string;
  column: string;
  operator: string;
  value: string;
}

export interface TableFilterProps<TData extends RowData> {
  table?: Table<TData>;
  columns: Column<TData, unknown>[];
  onFilterChange?: (filters: FilterRule[]) => void;
}

const operators = [
  { value: "equals", label: "Equals" },
  { value: "notEquals", label: "Not equals" },
  { value: "contains", label: "Contains" },
  { value: "notContains", label: "Does not contain" },
  { value: "startsWith", label: "Starts with" },
  { value: "endsWith", label: "Ends with" },
  { value: "isEmpty", label: "Is empty" },
  { value: "isNotEmpty", label: "Is not empty" },
];

export function TableFilter<TData extends RowData>({
  table,
  columns,
  onFilterChange,
}: TableFilterProps<TData>) {
  const [open, setOpen] = React.useState(false);
  const [filters, setFilters] = React.useState<FilterRule[]>([
    { id: "1", column: "", operator: "contains", value: "" },
  ]);

  const filterableColumns = columns.filter((col) => {
    return col.columnDef.enableColumnFilter !== false && col.id !== "actions";
  });

  React.useEffect(() => {
    const activeFilters: FilterRule[] = [];
    columns.forEach((column) => {
      const filterValue = column.getFilterValue();
      if (filterValue !== undefined && filterValue !== "") {
        if (typeof filterValue === "string") {
          activeFilters.push({
            id: Date.now().toString() + column.id,
            column: column.id,
            operator: "contains",
            value: filterValue,
          });
        }
      }
    });

    if (activeFilters.length > 0) {
      setFilters(activeFilters);
    } else {
      setFilters([{ id: "1", column: "", operator: "contains", value: "" }]);
    }
  }, [columns]);

  const addFilter = () => {
    const newFilter: FilterRule = {
      id: Date.now().toString(),
      column: "",
      operator: "contains",
      value: "",
    };
    setFilters([...filters, newFilter]);
  };

  const removeFilter = (id: string) => {
    if (filters.length > 1) {
      const newFilters = filters.filter((f) => f.id !== id);
      setFilters(newFilters);
      onFilterChange?.(newFilters);
    }
  };

  const updateFilter = (id: string, field: keyof FilterRule, value: string) => {
    const newFilters = filters.map((f) => (f.id === id ? { ...f, [field]: value } : f));
    setFilters(newFilters);
    onFilterChange?.(newFilters);
  };

  const clearAllFilters = () => {
    columns.forEach((column) => {
      if (column.getFilterValue()) {
        column.setFilterValue(undefined);
      }
    });

    setFilters([{ id: "1", column: "", operator: "contains", value: "" }]);
    onFilterChange?.([]);
  };

  const applyFilters = () => {
    const validFilters = filters.filter((f) => f.column && f.value);

    validFilters.forEach((filter) => {
      const column = columns.find((col) => col.id === filter.column);
      if (column) {
        const value = filter.value;

        switch (filter.operator) {
          case "equals":
            column.setFilterValue(
              (cellValue: unknown) => String(cellValue).toLowerCase() === value.toLowerCase(),
            );
            break;
          case "notEquals":
            column.setFilterValue(
              (cellValue: unknown) => String(cellValue).toLowerCase() !== value.toLowerCase(),
            );
            break;
          case "contains":
            column.setFilterValue(value);
            break;
          case "notContains":
            column.setFilterValue(
              (cellValue: unknown) =>
                !String(cellValue).toLowerCase().includes(value.toLowerCase()),
            );
            break;
          case "startsWith":
            column.setFilterValue((cellValue: unknown) =>
              String(cellValue).toLowerCase().startsWith(value.toLowerCase()),
            );
            break;
          case "endsWith":
            column.setFilterValue((cellValue: unknown) =>
              String(cellValue).toLowerCase().endsWith(value.toLowerCase()),
            );
            break;
          case "isEmpty":
            column.setFilterValue(
              (cellValue: unknown) => !cellValue || String(cellValue).trim() === "",
            );
            break;
          case "isNotEmpty":
            column.setFilterValue((cellValue: unknown) =>
              Boolean(cellValue && String(cellValue).trim() !== ""),
            );
            break;
          default:
            column.setFilterValue(value);
        }
      }
    });

    onFilterChange?.(validFilters);
    setOpen(false);
  };

  const activeFilterCount = filters.filter((f) => f.column && f.value).length;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <div className="flex items-center justify-center">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 cursor-pointer relative"
            title="Filter"
            aria-label="Filter"
          >
            <ListFilter size={16} />
            {activeFilterCount > 0 && (
              <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-primary text-[10px] font-medium text-primary-foreground flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </Button>
        </div>
      </PopoverTrigger>
      <PopoverContent className="w-[400px] p-0" align="end">
        <div className="flex flex-col max-h-[600px]">
          <div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
            <h4 className="font-medium text-sm">Filter</h4>
            {activeFilterCount > 0 && (
              <Button variant="ghost" size="sm" onClick={clearAllFilters} className="h-7 text-xs">
                Clear all
              </Button>
            )}
          </div>

          <div className="overflow-y-auto flex-1 px-4 py-4">
            <div className="space-y-3">
              {filters.map((filter, index) => (
                <div key={filter.id}>
                  {index > 0 && (
                    <div className="flex items-center gap-2 my-2">
                      <Separator className="flex-1" />
                      <span className="text-xs text-muted-foreground font-medium">AND</span>
                      <Separator className="flex-1" />
                    </div>
                  )}

                  <div className="space-y-2 p-3 rounded-lg border bg-muted/30">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs text-muted-foreground">Filter {index + 1}</Label>
                      {filters.length > 1 && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-5 w-5"
                          onClick={() => removeFilter(filter.id)}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Select
                        value={filter.column}
                        onValueChange={(v) => updateFilter(filter.id, "column", v)}
                      >
                        <SelectTrigger className="h-8 text-sm">
                          <SelectValue placeholder="Select column" />
                        </SelectTrigger>
                        <SelectContent>
                          {filterableColumns.map((column) => (
                            <SelectItem key={column.id} value={column.id}>
                              {renderTableColumnHeaderForMenu(table, column)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>

                      <Select
                        value={filter.operator}
                        onValueChange={(v) => updateFilter(filter.id, "operator", v)}
                      >
                        <SelectTrigger className="h-8 text-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {operators.map((op) => (
                            <SelectItem key={op.value} value={op.value}>
                              {op.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>

                      {filter.operator !== "isEmpty" && filter.operator !== "isNotEmpty" && (
                        <Input
                          placeholder="Enter value"
                          value={filter.value}
                          onChange={(e) => updateFilter(filter.id, "value", e.target.value)}
                          className="h-8 text-sm"
                        />
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={addFilter}
              className="w-full h-8 text-xs mt-3"
            >
              <Plus className="h-3 w-3 mr-1" />
              Add filter
            </Button>
          </div>

          <div className="flex gap-2 px-4 py-3 border-t shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setOpen(false)}
              className="flex-1 h-8"
            >
              Cancel
            </Button>
            <Button size="sm" onClick={applyFilters} className="flex-1 h-8">
              Apply filters
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
