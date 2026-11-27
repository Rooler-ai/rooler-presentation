import type { ColumnDef, SortingState, RowData } from "./table-features";

/**
 * Server-side sorting helpers. The table's client sort only orders the pages
 * already loaded — for the full dataset the backend accepts a unified `sort`
 * param ("field:dir,field2:dir", same engine as `filters`). Tables opt in by
 * mapping their column ids to backend sort fields and passing the serialized
 * param into the list hook.
 */

/** `column.id` → backend sort field (querykit key, may be nested: `telematics.motion_state`). */
export type SortFieldMap = Record<string, string>;

/** TanStack sorting state → backend `sort` param. Unmapped columns are skipped. */
export function sortingToParam(sorting: SortingState, map: SortFieldMap): string | undefined {
  const clauses = sorting
    .map((s) => {
      const field = map[s.id];
      return field ? `${field}:${s.desc ? "desc" : "asc"}` : null;
    })
    .filter((c): c is string => c !== null);
  return clauses.length ? clauses.join(",") : undefined;
}

/** Backend `sort` param → TanStack sorting state (unknown fields are dropped). */
export function paramToSorting(param: string | null | undefined, map: SortFieldMap): SortingState {
  if (!param) return [];
  const byField = new Map(Object.entries(map).map(([id, field]) => [field, id]));
  return param
    .split(",")
    .map((clause) => {
      const [field = "", dir] = clause.split(":");
      const id = byField.get(field.trim());
      return id ? { id, desc: dir?.trim() === "desc" } : null;
    })
    .filter((s): s is { id: string; desc: boolean } => s !== null);
}

/**
 * Restrict column sortability to what the backend actually supports: a column
 * is sortable only when it's mapped AND the live `query-config.sortable` lists
 * its field. Until the config loads nothing is sortable (prevents firing a
 * `sort` the server would 400 on).
 */
export function withServerSortability<TData extends RowData, TValue>(
  columns: ColumnDef<TData, TValue>[],
  map: SortFieldMap,
  sortable: string[] | undefined,
): ColumnDef<TData, TValue>[] {
  return columns.map((column) => {
    const field = column.id ? map[column.id] : undefined;
    return { ...column, enableSorting: Boolean(field && sortable?.includes(field)) };
  });
}
