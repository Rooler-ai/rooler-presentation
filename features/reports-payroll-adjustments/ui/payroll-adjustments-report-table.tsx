"use client";

import { useMemo, useState, type ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { SegmentedControl, toolbarIconButtonClass, useShowCompanyColumn } from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";
import { reportsPayrollAdjustmentsReportQueryConfig } from "@/shared/api/generated/reports/reports";
import {
  ReportsGetPayrollAdjustmentsReportEndpointType,
  type ExportQuery,
} from "@/shared/api/generated/models";

import { useInfinitePayrollAdjustmentsReportQuery } from "../hooks/use-payroll-adjustments-report-query";
import { getPayrollAdjustmentsReportColumns } from "./payroll-adjustments-report-columns";

type AdjustmentType = ReportsGetPayrollAdjustmentsReportEndpointType;

const TYPE_OPTIONS = [
  { value: ReportsGetPayrollAdjustmentsReportEndpointType.charge, label: "Charges" },
  { value: ReportsGetPayrollAdjustmentsReportEndpointType.pay, label: "Pay" },
] as const;

export interface PayrollAdjustmentsReportTableProps {
  renderToolbarEnd?: ReactNode;
  /**
   * Export the checked adjustments — their uuids only, never the board query, so
   * the file is exactly what the user ticked even after the filters changed
   * under the selection. Surfaced on the toolbar Export button.
   */
  onExport?: (selectedRowUuids: string[], filters?: Record<string, unknown>) => void;
  /**
   * Export the board: `query` is its current list request (panel filters + `params.type`) so
   * the file matches the rows on screen, `rowCount` their total.
   */
  onExportAll?: (
    filters?: Record<string, unknown>,
    query?: ExportQuery,
    rowCount?: number | null,
  ) => void;
  isExportDisabled?: boolean;
}

/**
 * Payroll Adjustments report (`GET /reports/payroll/adjustments`) — accessories,
 * balance charges, and ad-hoc pay/deductions. `type` (pay/charge) is a query
 * PARAM, not a querykit filter — pay lines and charge lines are different
 * backend tables with different filterable allowlists, so the toggle re-fetches
 * both the report rows AND the query-config, and `type` is merged into the
 * export filters by hand since `DataGridTable`'s own export wiring only ever
 * derives filters from its column-filter state, which this toggle isn't part of.
 */
export function PayrollAdjustmentsReportTable({
  renderToolbarEnd,
  onExport,
  onExportAll,
  isExportDisabled,
}: PayrollAdjustmentsReportTableProps = {}) {
  const [type, setType] = useState<AdjustmentType>(
    ReportsGetPayrollAdjustmentsReportEndpointType.charge,
  );

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    `reports-payroll-adjustments-${type}`,
    () => reportsPayrollAdjustmentsReportQueryConfig({ type }),
  );
  const { rules, setRules } = useUrlFilterRules(`payroll_adjustments_report_filters_${type}`);
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  const {
    isError: isListError,
    error: listError,
    refetch: refetchList,
    isFetching: isListFetching,
    rows,
    total,
    data: listData,
    isLoading,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useInfinitePayrollAdjustmentsReportQuery({
    type,
    filters,
  });

  /* Export sends the same request the list just made (minus paging) so the
     file holds exactly the rows on screen: the panel filters as `filters`,
     the Pay / Charge switch as `params.type` (the list endpoint's own name).
     Once the user narrows the report (panel filters) the Export button and
     dialog say how many rows the file will hold — the server total, `null`
     while it loads. */
  const exportQuery = useMemo<ExportQuery>(
    () => ({ filters: filters ?? null, search: null, sort: null, params: { type } }),
    [filters, type],
  );
  const exportRowCount = rules.length > 0 ? (listData ? total : null) : undefined;

  const showCompany = useShowCompanyColumn();
  const columns = useMemo(() => getPayrollAdjustmentsReportColumns({ showCompany }), [showCompany]);

  const withType = (base?: Record<string, unknown>) => ({ ...base, type });

  return (
    <div className={cn("flex min-h-0 flex-1 flex-col")}>
      <DataGridTable
        tableId={`reports-payroll-adjustments-${type}`}
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        enableSelection
        // Rows are keyed by uuid (`getRowId`), so a selection survives a filter
        // change and the ids the grid hands back are the uuids. A selection
        // still names its type in the flat filters — it sends no query.
        onExport={
          onExport
            ? (selected, exportFilters, selectedRowIds) =>
                onExport(selectedRowIds ?? selected.map((row) => row.uuid), withType(exportFilters))
            : undefined
        }
        onExportAll={
          onExportAll
            ? (exportFilters, query, rowCount) =>
                onExportAll(withType(exportFilters), query, rowCount)
            : undefined
        }
        isExportDisabled={isExportDisabled}
        exportQuery={exportQuery}
        exportRowCount={exportRowCount}
        exportSelectionViaToolbar
        renderToolbarRight={() => (
          <SegmentedControl
            value={type}
            onValueChange={setType}
            options={TYPE_OPTIONS}
            ariaLabel="Pay or charge lines"
          />
        )}
        /* `query-config.quick_filters` — the dimensions the backend ranks first
           for this entity. Renders nothing when it declares none. */
        renderToolbarLeft={() => (
          <QueryQuickFilters config={queryConfig} rules={rules} onChange={setRules} />
        )}
        renderToolbarEnd={
          <>
            <QueryFilterButton
              config={queryConfig}
              isLoading={isConfigLoading}
              activeCount={activeFieldCount(rules)}
              open={filtersOpen}
              onOpenChange={setFiltersOpen}
              className={toolbarIconButtonClass}
            />
            {renderToolbarEnd}
          </>
        }
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={isListError}
              error={listError}
              fallback="Failed to load this list"
              onRetry={() => void refetchList()}
              isRetrying={isListFetching}
            />
            <QueryFilterPanel
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              open={filtersOpen}
            />
          </>
        }
      />
    </div>
  );
}
