"use client";

import { ReportTable, type ReportTableToolbarProps } from "@/shared/ui/report-table";
import {
  reportsClaimsReportQueryConfig,
  reportsGetClaimsReportEndpoint,
} from "@/shared/api/generated/reports/reports";

import { claimsReportKeys } from "../api/query-keys";
import { getClaimsReportColumns } from "./claims-report-columns";

export type ClaimsReportTableProps = ReportTableToolbarProps;

/** Claims report (`GET /reports/claims`) — read-only, filterable, exportable. */
export function ClaimsReportTable(props: ClaimsReportTableProps = {}) {
  return (
    <ReportTable
      {...props}
      tableId="reports-claims"
      filtersParam="claims_report_filters"
      fetchQueryConfig={reportsClaimsReportQueryConfig}
      queryKeys={claimsReportKeys}
      fetchPage={reportsGetClaimsReportEndpoint}
      getColumns={getClaimsReportColumns}
      errorFallback="Failed to load the claims report"
    />
  );
}
