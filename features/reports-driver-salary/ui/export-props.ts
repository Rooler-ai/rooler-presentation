import type { ExportQuery } from "@/shared/api/generated/models";

/**
 * The export of one table key, wired in `app/` (`useTableExport`) — a feature
 * cannot import the export feature. Neither table is a querykit board, so the
 * dates (and the driver) go as `query.params`; the flat `filters` twin is kept
 * for a registry that does not report `supports_query`.
 */
export interface SalaryExportProps {
  onExportAll?: (
    filters?: Record<string, unknown>,
    query?: ExportQuery,
    rowCount?: number | null,
  ) => void;
  isExportDisabled?: boolean;
}
