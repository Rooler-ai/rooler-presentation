"use client";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useCallback } from "react";
import type { ExportQuery } from "@/shared/api/generated/models";
import { useExportTablesQuery } from "../api/use-exports";
import type { ExportTableKey } from "../lib/export-table-keys";
import type { TableExportColumn, TableExportColumnsMode } from "../lib/export-columns";
import { useExportStore } from "./use-export-store";

/**
 * @param exportColumns When provided, the export dialog offers exactly these
 *   columns (strict WYSIWYG — mirrors the table) instead of the backend's full
 *   field list.
 * @param options.columnsMode `"extend"` keeps every backend column and uses
 *   `exportColumns` only for their order and labels.
 *
 * `onExport` / `onExportAll` take an optional `query` — the table's own list
 * filters / sort / search. It is sent only to tables reporting `supports_query`
 * (in place of `filters`), so the file matches the rows on screen.
 * `onExportAll` also takes the board's `rowCount` (its server total) so the
 * dialog can say how many rows the file will hold.
 */
export function useTableExport(
  tableKey: ExportTableKey | string,
  exportColumns?: readonly TableExportColumn[],
  { columnsMode = "strict" }: { columnsMode?: TableExportColumnsMode } = {},
) {
  const { data: tables, isLoading: isExportTablesLoading } = useExportTablesQuery();
  const openExport = useExportStore((state) => state.openExport);

  const tableMetadata = tables?.find((t) => t.key === tableKey);

  const onExport = useCallback(
    (selectedRowUuids: string[], filters?: Record<string, unknown>, query?: ExportQuery) => {
      if (tableMetadata) {
        openExport(
          tableMetadata,
          selectedRowUuids,
          filters,
          "selection",
          exportColumns,
          query,
          undefined,
          columnsMode,
        );
      }
    },
    [tableMetadata, openExport, exportColumns, columnsMode],
  );

  const onExportAll = useCallback(
    (filters?: Record<string, unknown>, query?: ExportQuery, rowCount?: number | null) => {
      if (tableMetadata) {
        openExport(tableMetadata, [], filters, "all", exportColumns, query, rowCount, columnsMode);
      }
    },
    [tableMetadata, openExport, exportColumns, columnsMode],
  );

  // Without `data_export:read` the tables query never runs — keep the control disabled, not spinning.
  const canRead = useCan(PERMISSIONS.DATA_EXPORT_READ);
  const isExportDisabled = !canRead || isExportTablesLoading || !tableMetadata;

  return {
    onExport,
    onExportAll,
    isExportDisabled,
  };
}
