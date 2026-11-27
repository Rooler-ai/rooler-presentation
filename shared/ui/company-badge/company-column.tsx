import type { ColumnDef, RowData } from "@/shared/ui/data-grid-table/table-features";

import { CompanyBadge, type CompanyBadgeCompany, type CompanyBadgeEmpty } from "./company-badge";

/** The column id every table uses — map it in a `SortFieldMap` as `{ company: COMPANY_SORT_FIELD }`. */
export const COMPANY_COLUMN_ID = "company";
/** The querykit sort field of the company block (`sort=company.name:asc`). */
export const COMPANY_SORT_FIELD = "company.name";

export interface CompanyColumnOptions {
  /** Default `COMPANY_COLUMN_ID` ("company"). */
  id?: string;
  /** Default "Company". */
  header?: string;
  /** What a `null` company reads: "Unassigned" (default) or "Organization". */
  empty?: CompanyBadgeEmpty;
  /** A badge click narrows `?company=` to that company. Default on. */
  narrowOnClick?: boolean;
  size?: number;
  minSize?: number;
  /**
   * Client-side sort on the name (an unassigned row sorts as ""). A
   * server-sorted table overrides it through `withServerSortability` with
   * `{ [COMPANY_COLUMN_ID]: COMPANY_SORT_FIELD }`.
   */
  enableSorting?: boolean;
}

/**
 * The Company column for `DataGridTable` (and any table on the shared
 * `ColumnDef`): `CompanyBadge` of `getCompany(row)`, accessor = the name.
 * Include it only while `useShowCompanyColumn()` is true — a one-company view
 * keeps its layout; the grid places a column that appears later where the
 * definitions put it, so a stored column order survives.
 *
 * @example
 * const showCompany = useShowCompanyColumn();
 * const columns = useMemo(
 *   () => [...base, ...(showCompany ? [companyColumn<LoadRow>((r) => r.company)] : [])],
 *   [base, showCompany],
 * );
 */
export function companyColumn<T extends RowData>(
  getCompany: (row: T) => CompanyBadgeCompany | null | undefined,
  {
    id = COMPANY_COLUMN_ID,
    header = "Company",
    empty = "unassigned",
    narrowOnClick = true,
    size = 180,
    minSize = 140,
    enableSorting = true,
  }: CompanyColumnOptions = {},
): ColumnDef<T> {
  // `ColumnDef<T>`, not `ColumnDef<T, string>`: spread into a table's
  // `ColumnDef<T>[]` the narrower value type broke inference for the whole
  // array, so every caller had to cast.
  return {
    id,
    header,
    accessorFn: (row) => getCompany(row)?.name?.trim() ?? "",
    cell: ({ row }) => (
      <CompanyBadge
        company={getCompany(row.original)}
        empty={empty}
        narrowOnClick={narrowOnClick}
      />
    ),
    size,
    minSize,
    enableSorting,
  };
}
