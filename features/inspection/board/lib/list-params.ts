import type { SortFieldMap } from "@/shared/ui/data-grid-table/server-sorting";

/**
 * The Inspections tab's result quick filter — the list API's own `result`
 * param (G2: not part of querykit `filters`), "all" sending none.
 */
export type ResultFilter = "all" | "clean" | "violations" | "oos";

export const RESULT_FILTERS: ReadonlyArray<{ value: ResultFilter; label: string }> = [
  { value: "all", label: "All results" },
  { value: "clean", label: "Clean" },
  { value: "violations", label: "With violations" },
  { value: "oos", label: "Out of service" },
];

export const isResultFilter = (value: string | null | undefined): value is ResultFilter =>
  RESULT_FILTERS.some((filter) => filter.value === value);

/** Per-filter row totals (`meta.total` of each), `undefined` while one loads. */
export type ResultFilterCounts = Partial<Record<ResultFilter, number>>;

/** The result select's rows: each filter with its count (left off until it is known). */
export const resultFilterItems = (
  counts: ResultFilterCounts,
): Array<{ value: ResultFilter; label: string; count?: number }> =>
  RESULT_FILTERS.map((filter) => {
    const count = counts[filter.value];
    return count === undefined ? { ...filter } : { ...filter, count };
  });

/** The panel's labels for `record_source` — the same words as the Source pill. */
export const SOURCE_FILTER_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "both", label: "FMCSA and report" },
  { value: "fmcsa_only", label: "Only on FMCSA" },
  { value: "report_only", label: "Waiting on FMCSA" },
  { value: "not_ours", label: "Not our truck" },
];

/**
 * Column id → querykit sort path. Only paths `Inspection.__sortable__` lists;
 * `withServerSortability` still gates each on the live `query-config`.
 * Driver, violations, points, result and status are computed per row and
 * don't sort server-side.
 */
export const INSPECTION_SORT_FIELDS: SortFieldMap = {
  date: "inspection_date",
  report: "report_number",
  state: "state",
  level: "inspection_level",
  truck: "truck.truck_number",
  trailer: "trailer.trailer_number",
  oos: "out_of_service",
  source: "record_source",
  dataqs: "data_q",
};

/** The list / CSV request params (querykit `search` + `filters` + `sort`, `result` on its own). */
export interface InspectionsListParams {
  search?: string;
  filters?: string;
  sort?: string;
  result?: string;
}

/** The table's state → the request params shared by the list, the counts and the CSV. */
export const buildInspectionsListParams = ({
  search,
  filters,
  sort,
  result,
}: {
  search: string;
  filters: string | undefined;
  sort: string | undefined;
  result: ResultFilter;
}): InspectionsListParams => {
  const params: InspectionsListParams = {};
  const term = search.trim();
  if (term) params.search = term;
  if (filters) params.filters = filters;
  if (sort) params.sort = sort;
  if (result !== "all") params.result = result;
  return params;
};

/**
 * The list's narrowing (search + panel filters) under one result, without the
 * column sort — each pill's count, and the CSV (the report endpoint sorts by
 * its own fields).
 */
export const countParamsFor = (
  params: InspectionsListParams,
  result: ResultFilter,
): InspectionsListParams => {
  const narrowing: InspectionsListParams = {};
  if (params.search) narrowing.search = params.search;
  if (params.filters) narrowing.filters = params.filters;
  if (result !== "all") narrowing.result = result;
  return narrowing;
};
