"use client";

import { create } from "zustand";
import type { ExportableTableInfo, ExportQuery } from "@/shared/api/generated/models";
import type { TableExportColumn, TableExportColumnsMode } from "../lib/export-columns";

export type ExportScope = "selection" | "all";

interface ExportStore {
  /** Metadata of the table currently being exported or prepared */
  activeTable: ExportableTableInfo | null;
  /**
   * The owning table's declared export columns (strict WYSIWYG). When set, the
   * dialog offers exactly these (intersected with backend metadata) instead of
   * the full backend field list.
   */
  tableColumns: TableExportColumn[] | null;
  /** How `tableColumns` apply — see `TableExportColumnsMode`. */
  tableColumnsMode: TableExportColumnsMode;
  /** Whether the configuration dialog is open */
  isDialogOpen: boolean;
  /** Initial values for the dialog (e.g. selected rows) */
  initialRowUuids: string[] | null;
  /** Initial filters to pass to the export request */
  initialFilters: Record<string, unknown> | null;
  /**
   * The table's own list query (filters / sort / search). Sent instead of
   * `initialFilters` when the table reports `supports_query`, so the file holds
   * exactly the rows on screen.
   */
  initialQuery: ExportQuery | null;
  /**
   * How many rows a whole-table export covers — the board's server total once
   * its filters / search narrow it. `null` when the board did not say.
   */
  initialRowCount: number | null;
  /** How the export dialog was opened */
  exportScope: ExportScope | null;

  // Actions
  openExport: (
    table: ExportableTableInfo,
    rowUuids?: string[],
    filters?: Record<string, unknown>,
    scope?: ExportScope,
    tableColumns?: readonly TableExportColumn[],
    query?: ExportQuery,
    rowCount?: number | null,
    tableColumnsMode?: TableExportColumnsMode,
  ) => void;
  closeExport: () => void;
}

export const useExportStore = create<ExportStore>((set) => ({
  activeTable: null,
  tableColumns: null,
  tableColumnsMode: "strict",
  isDialogOpen: false,
  initialRowUuids: null,
  initialFilters: null,
  initialQuery: null,
  initialRowCount: null,
  exportScope: null,

  openExport: (
    table,
    rowUuids = [],
    filters,
    scope,
    tableColumns,
    query,
    rowCount,
    tableColumnsMode = "strict",
  ) => {
    const hasSelection = rowUuids.length > 0;
    const resolvedScope: ExportScope = scope ?? (hasSelection ? "selection" : "all");

    set({
      activeTable: table,
      tableColumns: tableColumns ? [...tableColumns] : null,
      tableColumnsMode,
      isDialogOpen: true,
      initialRowUuids: hasSelection ? rowUuids : null,
      initialFilters: filters ?? null,
      initialQuery: query ?? null,
      initialRowCount: rowCount ?? null,
      exportScope: resolvedScope,
    });
  },

  closeExport: () =>
    set({
      isDialogOpen: false,
      activeTable: null,
      tableColumns: null,
      tableColumnsMode: "strict",
      initialRowUuids: null,
      initialFilters: null,
      initialQuery: null,
      initialRowCount: null,
      exportScope: null,
    }),
}));
