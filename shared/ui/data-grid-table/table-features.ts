import {
  columnFilteringFeature,
  columnOrderingFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createFilteredRowModel,
  createSortedRowModel,
  filterFns,
  rowSelectionFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  type Cell as CoreCell,
  type CellContext as CoreCellContext,
  type CellData,
  type Column as CoreColumn,
  type ColumnDef as CoreColumnDef,
  type FilterFn as CoreFilterFn,
  type Header as CoreHeader,
  type HeaderContext as CoreHeaderContext,
  type HeaderGroup as CoreHeaderGroup,
  type Row as CoreRow,
  type RowData,
  type Table as CoreTable,
} from "@tanstack/react-table";

/**
 * The ONE feature set every table in the app is built with (TanStack Table v9
 * registers features explicitly instead of bundling all of them).
 *
 * v9 threads this set through every public type as an invariant first generic
 * — `ColumnDef<TFeatures, TData>` — so a column written against a different set
 * would not be assignable to `DataGridTable`. The aliases below pin it once:
 * import `ColumnDef`, `Row`, `Table`… from `@/shared/ui/data-grid-table`, never
 * from `@tanstack/react-table`, and they read exactly as they did in v8.
 *
 * Adding a capability (pinning, expanding, grouping…) = register its feature
 * here. An API that "does not exist" on a row or column means its feature is
 * not in this list — not that v9 removed it.
 *
 * The whole `sortFns` / `filterFns` registries are registered on purpose: a
 * column without its own `sortFn` / `filterFn` resolves one by value type
 * ("auto"), exactly as v8 did, and that lookup needs the built-ins present.
 */
export const dataGridTableFeatures = tableFeatures({
  rowSortingFeature,
  columnFilteringFeature,
  columnVisibilityFeature,
  columnOrderingFeature,
  columnSizingFeature,
  columnResizingFeature,
  rowSelectionFeature,
  sortedRowModel: createSortedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  sortFns,
  filterFns,
});

export type DataGridTableFeatures = typeof dataGridTableFeatures;

export type ColumnDef<TData extends RowData, TValue extends CellData = unknown> = CoreColumnDef<
  DataGridTableFeatures,
  TData,
  TValue
>;
export type Table<TData extends RowData> = CoreTable<DataGridTableFeatures, TData>;
export type Row<TData extends RowData> = CoreRow<DataGridTableFeatures, TData>;
export type Column<TData extends RowData, TValue extends CellData = unknown> = CoreColumn<
  DataGridTableFeatures,
  TData,
  TValue
>;
export type Cell<TData extends RowData, TValue extends CellData = unknown> = CoreCell<
  DataGridTableFeatures,
  TData,
  TValue
>;
export type Header<TData extends RowData, TValue extends CellData = unknown> = CoreHeader<
  DataGridTableFeatures,
  TData,
  TValue
>;
export type HeaderGroup<TData extends RowData> = CoreHeaderGroup<DataGridTableFeatures, TData>;
export type CellContext<TData extends RowData, TValue extends CellData = unknown> = CoreCellContext<
  DataGridTableFeatures,
  TData,
  TValue
>;
export type HeaderContext<
  TData extends RowData,
  TValue extends CellData = unknown,
> = CoreHeaderContext<DataGridTableFeatures, TData, TValue>;
export type FilterFn<TData extends RowData> = CoreFilterFn<DataGridTableFeatures, TData>;

export type {
  RowData,
  SortingState,
  ColumnSizingState,
  ColumnVisibilityState,
  RowSelectionState,
  OnChangeFn,
  Updater,
} from "@tanstack/react-table";
