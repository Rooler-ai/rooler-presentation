"use client";

import { ReportTable, type ReportTableToolbarProps } from "@/shared/ui/report-table";
import {
  reportsTripsReportQueryConfig,
  reportsGetTripsReport,
} from "@/shared/api/generated/reports/reports";

import { tripsReportKeys } from "../api/query-keys";
import { getTripsReportColumns } from "./trips-report-columns";

export type TripsReportTableProps = ReportTableToolbarProps;

/** Trip & Load report (`GET /reports/trips`) — read-only, filterable, exportable. */
export function TripsReportTable(props: TripsReportTableProps = {}) {
  return (
    <ReportTable
      {...props}
      tableId="reports-trips"
      filtersParam="trips_report_filters"
      fetchQueryConfig={reportsTripsReportQueryConfig}
      queryKeys={tripsReportKeys}
      fetchPage={reportsGetTripsReport}
      getColumns={getTripsReportColumns}
      errorFallback="Failed to load the trips report"
    />
  );
}
