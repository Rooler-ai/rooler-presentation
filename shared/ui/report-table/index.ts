/**
 * Reports kit — the one table every paged, read-only, exportable report
 * (`GET /reports/…` over the `{ items, meta }` envelope) is a configuration
 * of. A report slice keeps its endpoint, query keys, columns and names and
 * renders `<ReportTable … />`; grouped / aging / matrix and unpaged reports
 * have their own rendering.
 */
export {
  ReportTable,
  type ReportTableProps,
  type ReportTableToolbarProps,
} from "./ui/report-table";
