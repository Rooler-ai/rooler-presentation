"use client";

import { ReportTable, type ReportTableToolbarProps } from "@/shared/ui/report-table";
import {
  reportsDotInspectionsReportQueryConfig,
  reportsGetDotInspectionsReportEndpoint,
} from "@/shared/api/generated/reports/reports";

import { dotInspectionsReportKeys } from "../api/query-keys";
import { getDotInspectionsReportColumns } from "./dot-inspections-report-columns";

export type DotInspectionsReportTableProps = ReportTableToolbarProps;

/** DOT Inspections report (`GET /reports/dot-inspections`) — read-only, filterable, exportable. */
export function DotInspectionsReportTable(props: DotInspectionsReportTableProps = {}) {
  return (
    <ReportTable
      {...props}
      tableId="reports-dot-inspections"
      filtersParam="dot_inspections_report_filters"
      fetchQueryConfig={reportsDotInspectionsReportQueryConfig}
      queryKeys={dotInspectionsReportKeys}
      fetchPage={reportsGetDotInspectionsReportEndpoint}
      getColumns={getDotInspectionsReportColumns}
      errorFallback="Failed to load the DOT inspections report"
    />
  );
}
