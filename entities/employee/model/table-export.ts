import type { ExportQuery } from "@/shared/api/generated/models";

/**
 * The toolbar "Export" of an employee table, wired by the page that composes
 * it (`useTableExport` lives in another feature): the whole list as it is
 * filtered now. Absent = no Export button.
 */
export interface EmployeeTableExport {
  /** Opens the export dialog with the list's own query, so the file matches the rows on screen. */
  onExportAll: (
    filters?: Record<string, unknown>,
    query?: ExportQuery,
    rowCount?: number | null,
  ) => void;
  /** The exportable-tables list is loading, or the backend has not registered this table. */
  isExportDisabled: boolean;
}
