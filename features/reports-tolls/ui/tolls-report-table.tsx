"use client";

import { ReportTable, type ReportTableToolbarProps } from "@/shared/ui/report-table";
import {
  reportsTollReportQueryConfig,
  reportsGetTollReportEndpoint,
} from "@/shared/api/generated/reports/reports";

import { tollsReportKeys } from "../api/query-keys";
import { getTollsReportColumns } from "./tolls-report-columns";

export type TollsReportTableProps = ReportTableToolbarProps;

/**
 * Toll report (`GET /reports/tolls`) — read-only, filterable, exportable. The
 * report sends no `charged`, so its export carries no `params`.
 */
export function TollsReportTable(props: TollsReportTableProps = {}) {
  return (
    <ReportTable
      {...props}
      tableId="reports-tolls"
      filtersParam="tolls_report_filters"
      fetchQueryConfig={reportsTollReportQueryConfig}
      queryKeys={tollsReportKeys}
      fetchPage={reportsGetTollReportEndpoint}
      getColumns={getTollsReportColumns}
      errorFallback="Failed to load the tolls report"
    />
  );
}
