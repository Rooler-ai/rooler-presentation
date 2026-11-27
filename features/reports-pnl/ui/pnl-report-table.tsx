"use client";

import { useMemo, useState } from "react";

import { DateField, SegmentedControl, useShowCompanyColumn } from "@/shared/ui";
import type { ExportQuery } from "@/shared/api/generated/models";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/shared/ui/components/empty";
import { ReportsGetPnlReportEndpointGroupBy } from "@/shared/api/generated/models";

import { usePnlReportQuery } from "../hooks/use-pnl-report-query";
import { pnlRowId } from "../lib/pnl-row-id";
import { getPnlReportColumns } from "./pnl-report-columns";

type GroupBy = ReportsGetPnlReportEndpointGroupBy;

const GROUP_BY_OPTIONS = [
  { value: ReportsGetPnlReportEndpointGroupBy.driver, label: "Driver" },
  { value: ReportsGetPnlReportEndpointGroupBy.dispatcher, label: "Dispatcher" },
  { value: ReportsGetPnlReportEndpointGroupBy.truck, label: "Truck" },
] as const;

export interface PnlReportTableProps {
  /**
   * Export the report: a non-querykit board, so everything the list takes —
   * the (required) date range and `group_by` — goes as `query.params`. The flat
   * `filters` twin is kept for a registry that does not report `supports_query`.
   */
  onExportAll?: (
    filters?: Record<string, unknown>,
    query?: ExportQuery,
    rowCount?: number | null,
  ) => void;
  isExportDisabled?: boolean;
}

/**
 * P&L report (`GET /reports/pnl`) — a pure aggregate, no querykit filters: the
 * date range and `group_by` ARE the filters. `group_by=dispatcher`/`truck` are
 * rollups (a driver split across two dispatchers/trucks counts entirely under
 * whichever earned the plurality of their gross), not an exact per-load split
 * — see `PnlRow`'s own doc comment. No row-level selection export — the whole
 * period's result set is always small enough to export as one shot. Over
 * several companies a row is one (company, target) pair — keyed by both, the
 * footer totals still sum every row.
 */
export function PnlReportTable({ onExportAll, isExportDisabled }: PnlReportTableProps = {}) {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [groupBy, setGroupBy] = useState<GroupBy>(ReportsGetPnlReportEndpointGroupBy.driver);

  const {
    data: rows,
    isLoading,
    isFetching,
  } = usePnlReportQuery({
    start_date: startDate,
    end_date: endDate,
    group_by: groupBy,
  });

  const resolvedRows = useMemo(() => rows ?? [], [rows]);
  const showCompany = useShowCompanyColumn();
  const columns = useMemo(
    () => getPnlReportColumns(resolvedRows, { showCompany }),
    [resolvedRows, showCompany],
  );

  const hasRange = Boolean(startDate && endDate);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <div className="w-[160px]">
          <DateField
            value={startDate}
            onChange={setStartDate}
            placeholder="Start date"
            max={endDate || undefined}
          />
        </div>
        <span className="text-label-tertiary">–</span>
        <div className="w-[160px]">
          <DateField
            value={endDate}
            onChange={setEndDate}
            placeholder="End date"
            min={startDate || undefined}
          />
        </div>
        <SegmentedControl
          value={groupBy}
          onValueChange={setGroupBy}
          options={GROUP_BY_OPTIONS}
          ariaLabel="Group by"
        />
        <div className="ml-auto">
          <button
            type="button"
            disabled={isExportDisabled || !hasRange}
            onClick={() => {
              const listParams = { start_date: startDate, end_date: endDate, group_by: groupBy };
              onExportAll?.(listParams, { params: listParams });
            }}
            className="h-9 cursor-pointer rounded-[10px] border border-line bg-surface px-4 text-sm font-medium text-label transition-colors hover:bg-surface-secondary disabled:cursor-not-allowed disabled:opacity-50"
          >
            Export
          </button>
        </div>
      </div>

      {!hasRange ? (
        <Empty className="flex-1">
          <EmptyHeader>
            <EmptyTitle>Pick a date range</EmptyTitle>
            <EmptyDescription>
              P&amp;L is computed for a period — choose a start and end date.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <DataGridTable
            tableId="reports-pnl"
            toolbarVariant="standalone"
            compactLayout
            columns={columns}
            data={resolvedRows}
            getRowId={pnlRowId}
            isLoading={isLoading || isFetching}
          />
        </div>
      )}
    </div>
  );
}
