"use client";

import { ReportTable, type ReportTableToolbarProps } from "@/shared/ui/report-table";
import {
  reportsFuelReportQueryConfig,
  reportsGetFuelReportEndpoint,
} from "@/shared/api/generated/reports/reports";

import { fuelReportKeys } from "../api/query-keys";
import { getFuelReportColumns } from "./fuel-report-columns";

export type FuelReportTableProps = ReportTableToolbarProps;

/**
 * Fuel report (`GET /reports/fuel`) — read-only, filterable, exportable. The
 * report sends no `charged`, so its export carries no `params`.
 */
export function FuelReportTable(props: FuelReportTableProps = {}) {
  return (
    <ReportTable
      {...props}
      tableId="reports-fuel"
      filtersParam="fuel_report_filters"
      fetchQueryConfig={reportsFuelReportQueryConfig}
      queryKeys={fuelReportKeys}
      fetchPage={reportsGetFuelReportEndpoint}
      getColumns={getFuelReportColumns}
      errorFallback="Failed to load the fuel report"
    />
  );
}
