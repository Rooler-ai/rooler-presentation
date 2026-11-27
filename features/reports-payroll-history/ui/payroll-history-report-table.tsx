"use client";

import { ReportTable, type ReportTableToolbarProps } from "@/shared/ui/report-table";
import {
  reportsPayrollHistoryReportQueryConfig,
  reportsGetPayrollHistoryReportEndpoint,
} from "@/shared/api/generated/reports/reports";

import { payrollHistoryReportKeys } from "../api/query-keys";
import { getPayrollHistoryReportColumns } from "./payroll-history-report-columns";

export type PayrollHistoryReportTableProps = ReportTableToolbarProps;

/** Payroll History report (`GET /reports/payroll/history`) — read-only, filterable, exportable. */
export function PayrollHistoryReportTable(props: PayrollHistoryReportTableProps = {}) {
  return (
    <ReportTable
      {...props}
      tableId="reports-payroll-history"
      filtersParam="payroll_history_report_filters"
      fetchQueryConfig={reportsPayrollHistoryReportQueryConfig}
      queryKeys={payrollHistoryReportKeys}
      fetchPage={reportsGetPayrollHistoryReportEndpoint}
      getColumns={getPayrollHistoryReportColumns}
      errorFallback="Failed to load the payroll history report"
    />
  );
}
