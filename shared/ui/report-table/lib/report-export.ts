import type { ExportQuery } from "@/shared/api/generated/models";

/**
 * The export request of a report table: the same request the list just made,
 * minus paging, so the file holds exactly the rows on screen. A report has no
 * search box and no server sort — only the panel filters.
 */
export const reportExportQuery = (filters: string | undefined): ExportQuery => ({
  filters: filters ?? null,
  search: null,
  sort: null,
});

/**
 * How many rows the exported file will hold, for the Export button and dialog:
 * `undefined` while the report is not narrowed (nothing to announce), `null`
 * while a narrowed list is still loading, otherwise the server total.
 */
export const reportExportRowCount = ({
  isNarrowed,
  isLoaded,
  total,
}: {
  /** The user set at least one panel filter. */
  isNarrowed: boolean;
  /** The list has answered at least once. */
  isLoaded: boolean;
  total: number;
}): number | null | undefined => {
  if (!isNarrowed) return undefined;
  return isLoaded ? total : null;
};

/**
 * The uuids of the checked rows. The grid hands back the ids it keyed the rows
 * by (the uuids — `getRowId`), which also cover rows no longer on screen; the
 * rows themselves are the fallback.
 */
export const selectedReportUuids = (
  selected: ReadonlyArray<{ uuid: string }>,
  selectedRowIds: readonly string[] | undefined,
): string[] => (selectedRowIds ? [...selectedRowIds] : selected.map((row) => row.uuid));
