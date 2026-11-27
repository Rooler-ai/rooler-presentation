"use client";

import { useCallback } from "react";

import { ReportTable, type ReportTableToolbarProps } from "@/shared/ui/report-table";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import {
  reportsGetReceivablesReportEndpoint,
  reportsReceivablesReportQueryConfig,
} from "@/shared/api/generated/reports/reports";

import { receivablesReportKeys } from "../api/query-keys";
import { getReceivablesReportColumns } from "./receivables-report-columns";

export type ReceivablesReportTableProps = ReportTableToolbarProps;

/**
 * Receivables report (`GET /reports/receivables`) — one row per invoiced load,
 * terms-based aging computed per row. The grouped-by-customer and
 * customer × aging-bucket matrix views are separate endpoints with no
 * paginated-list shape (`/receivables/grouped`, `/receivables/aging`) — not
 * built yet, need their own bespoke rendering, not this table.
 */
export function ReceivablesReportTable(props: ReceivablesReportTableProps = {}) {
  const { invoicePageHref } = useEntityDetailUrlOpeners();
  const getColumns = useCallback(
    ({ showCompany }: { showCompany: boolean }) =>
      getReceivablesReportColumns({ invoiceHref: invoicePageHref, showCompany }),
    [invoicePageHref],
  );

  return (
    <ReportTable
      {...props}
      tableId="reports-receivables"
      filtersParam="receivables_report_filters"
      fetchQueryConfig={reportsReceivablesReportQueryConfig}
      queryKeys={receivablesReportKeys}
      fetchPage={reportsGetReceivablesReportEndpoint}
      getColumns={getColumns}
      errorFallback="Failed to load the receivables report"
    />
  );
}
