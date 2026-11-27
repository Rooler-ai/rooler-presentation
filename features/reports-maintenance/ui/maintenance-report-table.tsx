"use client";

import { ReportTable, type ReportTableToolbarProps } from "@/shared/ui/report-table";
import {
  reportsMaintenanceReportQueryConfig,
  reportsGetMaintenanceReportEndpoint,
} from "@/shared/api/generated/reports/reports";

import { maintenanceReportKeys } from "../api/query-keys";
import { getMaintenanceReportColumns } from "./maintenance-report-columns";

/**
 * The page exports under `work_orders`, which accepts this report's filter
 * fields (confirmed by the backend 2026-09-24).
 */
export type MaintenanceReportTableProps = ReportTableToolbarProps;

/** Maintenance report (`GET /reports/maintenance`) — read-only, filterable, exportable. */
export function MaintenanceReportTable(props: MaintenanceReportTableProps = {}) {
  return (
    <ReportTable
      {...props}
      tableId="reports-maintenance"
      filtersParam="maintenance_report_filters"
      fetchQueryConfig={reportsMaintenanceReportQueryConfig}
      queryKeys={maintenanceReportKeys}
      fetchPage={reportsGetMaintenanceReportEndpoint}
      getColumns={getMaintenanceReportColumns}
      errorFallback="Failed to load the maintenance report"
    />
  );
}
