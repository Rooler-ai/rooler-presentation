"use client";

import { useMemo, useState } from "react";

import { SearchField, useShowCompanyColumn } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/shared/ui/components/empty";
import { QueryFilterError } from "@/shared/ui/query-filters";

import { useSalaryReportQuery } from "../hooks/use-driver-salary-queries";
import { salaryReportExportParams, type SalaryRangeParams } from "../lib/salary-params";
import {
  filterSalaryLines,
  salaryReportLines,
  salaryReportTotals,
  type SalaryReportLine,
} from "../lib/salary-report";
import type { SalaryExportProps } from "./export-props";
import { getSalaryReportColumns } from "./salary-report-columns";

export interface SalaryReportTableProps {
  params: SalaryRangeParams;
  onOpenDriver: (driverUuid: string, driverName: string) => void;
  /** Switches to the payout grid — offered when the range has no statements. */
  onOpenPayout: () => void;
  /** The `salary_report` export. */
  tableExport?: SalaryExportProps;
}

/**
 * Salary report (`GET /reports/payroll/salary`) — one row per driver per
 * company for the pay periods that start inside the range. The endpoint is not
 * paged, so the search, the sorting (a header click) and the totals row are
 * all done here, over the rows on screen.
 */
export function SalaryReportTable({
  params,
  onOpenDriver,
  onOpenPayout,
  tableExport,
}: SalaryReportTableProps) {
  const [search, setSearch] = useState("");
  const { data, isLoading, isError, error, refetch, isFetching } = useSalaryReportQuery(params);

  const lines = useMemo(() => salaryReportLines(data), [data]);
  const visible = useMemo(() => filterSalaryLines(lines, search), [lines, search]);
  const totals = useMemo(() => salaryReportTotals(visible), [visible]);
  const showCompany = useShowCompanyColumn();

  const columns = useMemo(
    () =>
      getSalaryReportColumns({
        totals,
        hasRows: visible.length > 0,
        showCompany,
        onOpenDriver: (line: SalaryReportLine) =>
          onOpenDriver(line.row.driver.uuid, line.row.driver.full_name),
      }),
    [totals, visible.length, showCompany, onOpenDriver],
  );

  const exportAll = tableExport?.onExportAll;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DataGridTable
        tableId="reports-driver-salary"
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        columns={columns}
        data={isError ? [] : visible}
        getRowId={(line) => line.id}
        isLoading={isLoading}
        onRowClick={(line) => onOpenDriver(line.row.driver.uuid, line.row.driver.full_name)}
        // The file is the whole report for these dates — the search box only narrows the screen.
        onExportAll={
          exportAll
            ? () => {
                const exportParams = salaryReportExportParams(params);
                exportAll(exportParams, { params: exportParams });
              }
            : undefined
        }
        isExportDisabled={tableExport?.isExportDisabled}
        renderToolbarLeft={() => (
          <SearchField
            value={search}
            onChange={setSearch}
            placeholder="Search driver"
            aria-label="Search the salary report by driver"
            className="w-[240px]"
          />
        )}
        renderBeforeBody={
          <QueryFilterError
            isError={isError}
            error={error}
            fallback="Failed to load the salary report"
            onRetry={() => void refetch()}
            isRetrying={isFetching}
          />
        }
        emptyState={
          isError ? null : lines.length > 0 ? (
            <Empty className="min-h-[240px]">
              <EmptyHeader>
                <EmptyTitle>No driver matches “{search.trim()}”</EmptyTitle>
                <EmptyDescription>
                  {lines.length} {lines.length === 1 ? "driver has" : "drivers have"} statements in
                  this range.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button variant="outline" onClick={() => setSearch("")}>
                  Clear search
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <Empty className="min-h-[240px]">
              <EmptyHeader>
                <EmptyTitle>No statements in this range</EmptyTitle>
                <EmptyDescription>
                  A driver appears here when a pay period with their statement starts inside the
                  range — even one still owed from earlier has no row without it. The Salary payout
                  tab lists everyone who is owed.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button variant="outline" onClick={onOpenPayout}>
                  Open Salary payout
                </Button>
              </EmptyContent>
            </Empty>
          )
        }
      />
    </div>
  );
}
