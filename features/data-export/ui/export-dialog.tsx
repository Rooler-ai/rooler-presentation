"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import { Download, FileJson, FileSpreadsheet, Loader2, Search } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Label } from "@/shared/ui/components/label";
import { Input } from "@/shared/ui/components/input";
import { ScrollArea } from "@/shared/ui/components/scroll-area";
import { useExportStore } from "../model/use-export-store";
import { useCreateExportMutation } from "../api/use-exports";
import { useTaskStore } from "@/entities/task/model/task-store";
import type { DataExportFormat } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { logger } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { jobCompanies, useCompanySelection, useKnownAccessibleCompanies } from "@/shared/tenancy";
import { exportCoverage } from "../lib/export-coverage";
import { hasMeaningfulExportFilters } from "../lib/has-meaningful-export-filters";
import { hasMeaningfulExportQuery } from "../lib/has-meaningful-export-query";
import {
  fallbackExportColumns,
  resolveExtendedExportColumns,
  resolveStrictExportColumns,
  type ResolvedExportColumn,
} from "../lib/export-columns";
import { capitalize } from "@/shared/lib/format";

/**
 * Excel, not CSV: exports are opened in a spreadsheet far more often than they
 * are parsed, and xlsx keeps column types and non-ASCII names intact where CSV
 * hands both to whatever the recipient's locale guesses. The dialog still
 * offers CSV — this is only what it lands on.
 */
const DEFAULT_EXPORT_FORMAT: DataExportFormat = "xlsx";

export function ExportDialog() {
  const {
    activeTable,
    tableColumns,
    tableColumnsMode,
    isDialogOpen,
    initialRowUuids,
    initialFilters,
    initialQuery,
    initialRowCount,
    exportScope,
    closeExport,
  } = useExportStore(
    useShallow((s) => ({
      activeTable: s.activeTable,
      tableColumns: s.tableColumns,
      tableColumnsMode: s.tableColumnsMode,
      isDialogOpen: s.isDialogOpen,
      initialRowUuids: s.initialRowUuids,
      initialFilters: s.initialFilters,
      initialQuery: s.initialQuery,
      initialRowCount: s.initialRowCount,
      exportScope: s.exportScope,
      closeExport: s.closeExport,
    })),
  );

  const createMutation = useCreateExportMutation();
  const addTask = useTaskStore((s) => s.addTask);
  const selection = useCompanySelection();
  const accessibleCompanies = useKnownAccessibleCompanies();

  const [selectedColumns, setSelectedColumns] = useState<string[]>([]);
  const [format, setFormat] = useState<DataExportFormat>(DEFAULT_EXPORT_FORMAT);
  const [searchQuery, setSearchQuery] = useState("");

  // Strict WYSIWYG when the table declared its columns ("extend" adds every
  // other backend column after them); otherwise the backend's full field list
  // (raw uuids hidden, names humanized).
  const columns: ResolvedExportColumn[] = useMemo(() => {
    if (!activeTable) return [];
    if (!tableColumns) return fallbackExportColumns(activeTable.columns);
    return tableColumnsMode === "extend"
      ? resolveExtendedExportColumns(tableColumns, activeTable.columns)
      : resolveStrictExportColumns(tableColumns, activeTable.columns);
  }, [activeTable, tableColumns, tableColumnsMode]);

  // Reset state when metadata changes
  useEffect(() => {
    if (activeTable) {
      setSelectedColumns(columns.map((c) => c.name));
      setFormat(DEFAULT_EXPORT_FORMAT);
      setSearchQuery("");
    }
  }, [activeTable, columns]);

  const filteredColumns = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return columns.filter(
      (col) => col.label.toLowerCase().includes(q) || col.name.toLowerCase().includes(q),
    );
  }, [columns, searchQuery]);

  const canExport = useCan(PERMISSIONS.DATA_EXPORT_CREATE);

  // No export permission → no dialog at all: the form's only purpose is the
  // Export submit, so hiding just that would leave an empty shell.
  if (!activeTable || !canExport) return null;

  const getNiceTableName = (key: string) => {
    const custom: Record<string, string> = {
      places: "Places table",
      trucks: "Trucks table",
      drivers: "Drivers table",
      trailers: "Trailers table",
      brokers: "Brokers table",
      loads: "Loads table",
      completed_loads: "Completed loads table",
      live_board: "Live board",
      claims: "Claims table",
      ar_batches: "AR batches table",
      contacts: "Contacts table",
      fuel_stops: "Fuel stops table",
    };
    if (custom[key]) return custom[key];
    const clean = key
      .replace(/[-_]/g, " ")
      .split(" ")
      .map((word) => capitalize(word))
      .join(" ");
    return `${clean} table`;
  };

  const niceTableName = getNiceTableName(activeTable.key);

  const hasRowSelection =
    exportScope === "selection" && initialRowUuids != null && initialRowUuids.length > 0;
  const isExportAll = exportScope === "all";
  // `query` and `filters` are mutually exclusive: a table that takes its
  // board's own query gets that, everything else keeps the flat filters.
  const sendQuery = Boolean(activeTable.supports_query && initialQuery);
  const hasTableFilters = sendQuery
    ? hasMeaningfulExportQuery(initialQuery)
    : hasMeaningfulExportFilters(initialFilters);
  // The board's server total for a filtered whole-table export — shown so the
  // user sees the same number the toolbar badge did.
  const filteredRowCount =
    isExportAll && hasTableFilters && initialRowCount != null ? initialRowCount : null;
  const filteredRowsLabel =
    filteredRowCount != null
      ? `${filteredRowCount.toLocaleString("en-US")} ${filteredRowCount === 1 ? "row" : "rows"}`
      : null;

  // The job is created under the page's selection: name the companies the file
  // covers (the task card repeats them) and the extra rows the board shows too.
  const startedUnder = jobCompanies(selection, accessibleCompanies);
  const coverage = exportCoverage(activeTable.key, selection, startedUnder?.companyNames ?? []);
  const coverageNote = coverage.note ? ` ${coverage.note}` : "";

  const handleToggleColumn = (columnName: string) => {
    setSelectedColumns((prev) =>
      prev.includes(columnName) ? prev.filter((c) => c !== columnName) : [...prev, columnName],
    );
  };

  const handleSelectAll = () => {
    setSelectedColumns(columns.map((c) => c.name));
  };

  const handleSelectNone = () => {
    setSelectedColumns([]);
  };

  const handleStartExport = async () => {
    try {
      const result = await createMutation.mutateAsync({
        tableKey: activeTable.key,
        request: {
          format,
          columns: selectedColumns,
          row_uuids: initialRowUuids,
          ...(sendQuery ? { query: initialQuery } : { filters: initialFilters }),
        },
      });

      addTask({
        id: result.uuid,
        type: "export",
        title: `Export ${niceTableName} (.${format.toUpperCase()})`,
        meta: {
          tableKey: activeTable.key,
          tableName: niceTableName,
          columnsCount: selectedColumns.length,
          // The job's companies travel with the task: its status checks carry
          // them, whatever `?company=` says by then (see `getExportJob`).
          ...startedUnder,
        },
      });

      closeExport();
    } catch (err) {
      // The mutation's HTTP failure is already reported (interceptor / MutationCache) —
      // this is a no-op for those and the only report for a local throw (F029).
      logger.captureException(err, { source: "data-export/start", tableKey: activeTable.key });
      showApiErrorToast(err, "Could not start the export.");
    }
  };

  const handleClose = () => {
    closeExport();
  };

  const isPending = createMutation.isPending;

  return (
    <Dialog open={isDialogOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-[480px] rounded-2xl border border-border/60 bg-card shadow-2xl p-6 overflow-hidden">
        <DialogHeader className="space-y-2">
          <div className="flex items-center gap-2.5">
            <DialogTitle className="flex items-center gap-2.5 text-base font-bold text-foreground/90">
              <div className="flex items-center justify-center h-8 w-8 rounded-lg bg-primary/10 text-primary">
                <Download className="h-4.5 w-4.5" />
              </div>
              Export {niceTableName}
            </DialogTitle>

            {hasRowSelection ? (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
                {initialRowUuids!.length} selected rows
              </span>
            ) : (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                {filteredRowsLabel ?? (isExportAll ? "All rows" : "Table export")} ·{" "}
                {coverage.companies}
              </span>
            )}
          </div>
          <DialogDescription className="text-xs text-muted-foreground/80 leading-relaxed">
            {hasRowSelection
              ? `Exporting only the ${initialRowUuids!.length} rows you currently selected. Customizable below.`
              : filteredRowsLabel
                ? `Exporting the ${filteredRowsLabel} the table shows now — its active filters and search apply.${coverageNote} Customizable below.`
                : isExportAll && hasTableFilters
                  ? `Exporting the rows the table shows now — its active filters and search apply.${coverageNote} Customizable below.`
                  : `Exporting the full table (${coverage.companies}).${coverageNote} Customizable below.`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-4">
          {/* Format Selection Cards */}
          <div className="space-y-2.5">
            <Label className="flex mb-3">Output Format</Label>
            <div className="grid grid-cols-2 gap-2.5">
              {/* CSV Card */}
              <div
                onClick={() => setFormat("csv")}
                className={cn(
                  "relative flex items-center gap-2.5 px-3 py-2 rounded-xl border-1 text-left cursor-pointer transition-all duration-200 select-none group",
                  format === "csv"
                    ? "border-primary bg-primary/5 shadow-sm shadow-primary/5"
                    : "border-border bg-card hover:bg-muted/30 hover:border-border/80",
                )}
              >
                <div
                  className={cn(
                    "flex items-center justify-center h-7 w-7 rounded-lg transition-colors duration-200 shrink-0",
                    format === "csv"
                      ? "bg-primary/10 text-primary"
                      : "bg-muted text-muted-foreground group-hover:bg-muted/80",
                  )}
                >
                  <FileJson className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <h5 className="text-xs font-bold text-foreground/90 leading-tight">CSV Format</h5>
                </div>
                {format === "csv" && (
                  <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold shrink-0">
                    ✓
                  </span>
                )}
              </div>

              {/* Excel Card */}
              <div
                onClick={() => setFormat("xlsx")}
                className={cn(
                  "relative flex items-center gap-2.5 px-3 py-2 rounded-xl border-1 text-left cursor-pointer transition-all duration-200 select-none group",
                  format === "xlsx"
                    ? "border-primary bg-primary/5 shadow-sm shadow-primary/5"
                    : "border-border bg-card hover:bg-muted/30 hover:border-border/80",
                )}
              >
                <div
                  className={cn(
                    "flex items-center justify-center h-7 w-7 rounded-lg transition-colors duration-200 shrink-0",
                    format === "xlsx"
                      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      : "bg-muted text-muted-foreground group-hover:bg-muted/80",
                  )}
                >
                  <FileSpreadsheet className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <h5 className="text-xs font-bold text-foreground/90 leading-tight">
                    Excel (XLSX)
                  </h5>
                </div>
                {format === "xlsx" && (
                  <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-primary text-primary-foreground text-[8px] font-bold shrink-0">
                    ✓
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Column Selection Section */}
          <div className="space-y-2.5">
            <Label className="flex mb-3">Select Columns</Label>
            <div className="relative flex items-center justify-between gap-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground/50" />
              <Input
                placeholder="Search table columns..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 text-xs rounded-xl border-border/60 bg-muted/20 focus-visible:bg-transparent"
              />
              <div className="flex gap-1.5">
                <Button
                  variant="outline"
                  onClick={handleSelectAll}
                  className="text-xs px-2.5 rounded-lg border-border/60 hover:bg-muted transition-all"
                >
                  Select All
                </Button>
                <Button
                  variant="outline"
                  onClick={handleSelectNone}
                  className="text-xs px-2.5 rounded-lg border-border/60 hover:bg-muted transition-all"
                >
                  Clear All
                </Button>
              </div>
            </div>

            {/* Scrollable grid of rounded columns cards */}
            <div className="rounded-xl border border-border/60">
              <ScrollArea className="h-[180px] rounded-none  p-2 bg-muted/5">
                {filteredColumns.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2">
                    {filteredColumns.map((column) => {
                      const isSelected = selectedColumns.includes(column.name);
                      return (
                        <div
                          key={column.name}
                          onClick={() => handleToggleColumn(column.name)}
                          className={cn(
                            "flex items-center space-x-2.5 p-2 rounded-lg border transition-all duration-200 cursor-pointer select-none",
                            isSelected
                              ? "bg-primary/5 border-primary/20 hover:bg-primary/10"
                              : "bg-transparent border-transparent hover:bg-muted/50",
                          )}
                        >
                          <Checkbox
                            id={`col-${column.name}`}
                            checked={isSelected}
                            onCheckedChange={() => {}} // onClick on parent div handles toggling
                            onClick={(e) => e.stopPropagation()} // prevent double toggles
                            className="data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground border-muted-foreground/30 rounded shrink-0 h-3.5 w-3.5"
                          />
                          <label
                            htmlFor={`col-${column.name}`}
                            className="text-xs font-bold truncate cursor-pointer select-none text-foreground/80 flex-1 leading-none"
                            title={column.label}
                          >
                            {column.label}
                          </label>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-[140px] text-center text-muted-foreground/60 gap-1">
                    <span className="text-xs font-semibold">
                      No columns match &quot;{searchQuery}&quot;
                    </span>
                    <span className="text-xs">
                      Try searching for something else or clear the query.
                    </span>
                  </div>
                )}
              </ScrollArea>
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground/80 font-medium px-0.5">
              <span>
                {selectedColumns.length} of {columns.length} columns selected
              </span>
              {searchQuery && <span>Showing {filteredColumns.length} results</span>}
            </div>
          </div>
        </div>

        <DialogFooter className="border-t border-border/40 pt-4 flex items-center justify-end gap-2">
          <Button
            variant="ghost"
            onClick={handleClose}
            disabled={isPending}
            className="h-9 px-4 rounded-xl text-xs font-semibold hover:bg-muted/80"
          >
            Cancel
          </Button>
          <Button
            onClick={handleStartExport}
            disabled={isPending || selectedColumns.length === 0}
            className="h-9 px-5 text-xs font-semibold rounded-xl gap-2 min-w-[130px] bg-primary hover:bg-primary/95 text-primary-foreground transition-all duration-200 shadow-md hover:shadow-lg active:scale-[0.98]"
          >
            {isPending ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Exporting...
              </>
            ) : (
              "Export"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
