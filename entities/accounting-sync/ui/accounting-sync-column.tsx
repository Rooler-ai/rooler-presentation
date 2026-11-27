import type { ColumnDef, RowData } from "@/shared/ui/data-grid-table/table-features";

import type { AccountingSyncState, AccountingSyncSummary } from "../model/accounting-sync";
import { AccountingSyncBadge, AccountingSyncSummaryBadge } from "./accounting-sync-badge";

/** The id of the status column in every list — a stored column layout knows it by this. */
export const ACCOUNTING_SYNC_COLUMN_ID = "accounting_sync";

/**
 * The column's header. Not the platform's name: a company may sync with more
 * than one, and a row says which on hover ("In QuickBooks as #57").
 */
const ACCOUNTING_SYNC_COLUMN_HEADER = "Sync";

export interface AccountingSyncColumnOptions {
  /**
   * The column it follows — as a rule the document's own status. Left out, or
   * not found, it goes last.
   */
  after?: string;
  /**
   * The column it stands before — `"actions"`, to close the row ahead of a
   * pinned Actions column. Wins over `after`; not found, `after` decides.
   */
  before?: string;
  size?: number;
  minSize?: number;
}

const placed = <T extends RowData>(
  columns: ColumnDef<T>[],
  column: ColumnDef<T>,
  { after, before }: Pick<AccountingSyncColumnOptions, "after" | "before">,
): ColumnDef<T>[] => {
  const indexOf = (id: string | undefined) =>
    id ? columns.findIndex((candidate) => candidate.id === id) : -1;
  const beforeIndex = indexOf(before);
  const afterIndex = indexOf(after);
  // Where the new column lands: ahead of `before`, else behind `after`, else last.
  const at = beforeIndex !== -1 ? beforeIndex : afterIndex !== -1 ? afterIndex + 1 : columns.length;
  return [...columns.slice(0, at), column, ...columns.slice(at)];
};

/**
 * A list's columns with the "Sync" column added: where each document stands
 * in the accounting system — "Synced" (which system, on hover), "Failed" (the
 * reason on hover), "Not synced" for one that was never sent. One value per column; not sortable (the
 * lists sort on the server — they filter on it instead, through their
 * `query-config`'s `accounting_sync_status`).
 *
 * Add it only while the list is offered the sync or a row already has a
 * record — a company without an accounting system gets no empty column.
 *
 * @example
 * const columns = useMemo(
 *   () => (showSync ? withAccountingSyncColumn(base, (row) => row.accounting_sync, { after: "status" }) : base),
 *   [base, showSync],
 * );
 */
export const withAccountingSyncColumn = <T extends RowData>(
  columns: ColumnDef<T>[],
  getSync: (row: T) => AccountingSyncState | null | undefined,
  { after, before, size = 150, minSize = 132 }: AccountingSyncColumnOptions = {},
): ColumnDef<T>[] =>
  placed(
    columns,
    {
      id: ACCOUNTING_SYNC_COLUMN_ID,
      header: ACCOUNTING_SYNC_COLUMN_HEADER,
      cell: ({ row }) => (
        <AccountingSyncBadge sync={getSync(row.original)} variant="dot" emptyLabel="Not synced" />
      ),
      size,
      minSize,
      enableSorting: false,
    },
    { after, before },
  );

/**
 * The same column for rows that stand for several documents — a bills batch, a
 * payroll run, an AR batch: "3 of 5" of the documents inside are in the books
 * (`accounting_sync_summary`). A batch is never synced itself.
 */
export const withAccountingSyncSummaryColumn = <T extends RowData>(
  columns: ColumnDef<T>[],
  getSummary: (row: T) => AccountingSyncSummary | null | undefined,
  {
    systemName,
    after,
    before,
    size = 140,
    minSize = 120,
  }: AccountingSyncColumnOptions & {
    /** "QuickBooks" — for the sentence behind the count (`useAccountingSyncListOffer().systemName`). */
    systemName?: string;
  } = {},
): ColumnDef<T>[] =>
  placed(
    columns,
    {
      id: ACCOUNTING_SYNC_COLUMN_ID,
      header: ACCOUNTING_SYNC_COLUMN_HEADER,
      cell: ({ row }) => (
        <AccountingSyncSummaryBadge summary={getSummary(row.original)} systemName={systemName} />
      ),
      size,
      minSize,
      enableSorting: false,
    },
    { after, before },
  );
