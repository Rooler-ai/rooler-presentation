"use client";

import { useMemo } from "react";

import type { ExportQuery } from "@/shared/api/generated/models";
import { useUrlDateRange } from "@/shared/hooks";
import { toIsoDate } from "@/shared/lib/format";
import { ScopedLink, StatTrendCard, useShowCompanyColumn } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/ui/components/empty";
import { IconFuel, IconInfoCircle } from "@/shared/ui/icons";

import { useIftaReportQuery } from "../hooks/use-ifta-report-query";
import {
  formatCount,
  formatGallons,
  formatMiles,
  formatMoney,
  formatMpg,
  formatPricePerGallon,
} from "../lib/formatters";
import { iftaCompanyTotals } from "../lib/ifta-company-totals";
import { lastCompleteQuarter, quarterOfRange } from "../lib/ifta-period";
import { iftaReportTotals, iftaStateLines } from "../lib/ifta-report-totals";
import { IftaPeriodPicker } from "./ifta-period-picker";
import { getIftaCompanyColumns, getIftaStateColumns } from "./ifta-report-columns";

/** A band's title in the table's own toolbar row — the settings gear sits beside it instead of over a blank strip. */
function SectionTitle({ title, caption }: { title: string; caption: string }) {
  return (
    <div className="flex min-w-0 flex-col">
      <h2 className="text-sm font-semibold text-label">{title}</h2>
      <p className="truncate text-xs text-label-tertiary">{caption}</p>
    </div>
  );
}

export interface IftaReportTableProps {
  /**
   * Export the report: a non-querykit board, so everything the list takes —
   * the (required) date range and `mode` — goes as `query.params`. The flat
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
 * IFTA report (`GET /reports/ifta`, `mode=manual` — the only mode with data).
 * Fuel purchases broken out by jurisdiction (from fuel transactions that carry
 * a state) and the selected companies' trip mileage, which is NOT split by
 * jurisdiction — a filing needs per-state miles from the ELD, so the page says
 * so in its own words instead of printing the backend's developer note. The
 * period lives in the URL (`?from=&to=`), the last complete quarter by
 * default: that is the one a filing is due for. With two or more companies in
 * the report a per-company block comes first — IFTA is filed per carrier.
 */
export function IftaReportTable({ onExportAll, isExportDisabled }: IftaReportTableProps = {}) {
  const [period, setPeriod] = useUrlDateRange(lastCompleteQuarter);
  const startDate = toIsoDate(period.start);
  const endDate = toIsoDate(period.end);

  const {
    data: report,
    isLoading,
    isFetching,
  } = useIftaReportQuery({ start_date: startDate, end_date: endDate, mode: "manual" });

  const totals = useMemo(() => iftaReportTotals(report), [report]);
  const stateRows = useMemo(
    () => iftaStateLines(report?.by_state, totals?.gallons ?? 0),
    [report, totals],
  );
  const columns = useMemo(() => getIftaStateColumns(), []);
  const companyRows = useMemo(() => iftaCompanyTotals(report?.by_company), [report]);
  const companyColumns = useMemo(() => getIftaCompanyColumns(), []);
  // The backend lists every selected company with fuel or miles in range; one
  // row would only repeat the totals.
  const showCompanies = companyRows.length >= 2;
  const severalCompanies = useShowCompanyColumn();
  const periodName = quarterOfRange(period)?.label ?? "this period";
  const noPurchases = Boolean(report) && stateRows.length === 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <IftaPeriodPicker value={period} onChange={setPeriod} />
        <div className="ml-auto">
          <Button
            variant="outline"
            disabled={isExportDisabled || noPurchases}
            onClick={() => {
              const listParams = { start_date: startDate, end_date: endDate, mode: "manual" };
              onExportAll?.(listParams, { params: listParams });
            }}
          >
            Export
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <StatTrendCard
          label="Fuel purchased"
          value={formatGallons(totals?.gallons)}
          valueSuffix={
            totals && totals.states > 0
              ? `in ${formatCount(totals.states)} ${totals.states === 1 ? "state" : "states"}`
              : undefined
          }
        />
        <StatTrendCard
          label="Fuel cost"
          value={formatMoney(totals?.fuelCost)}
          valueSuffix={
            totals?.pricePerGallon != null ? formatPricePerGallon(totals.pricePerGallon) : undefined
          }
        />
        <StatTrendCard label="Purchases" value={formatCount(totals?.purchases)} />
        <StatTrendCard
          label={severalCompanies ? "Miles (selection)" : "Miles"}
          value={formatMiles(totals?.miles)}
          valueSuffix={totals?.mpg != null ? formatMpg(totals.mpg) : undefined}
        />
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-line bg-surface-secondary p-3 text-sm text-label-secondary">
        <IconInfoCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
        <p>
          Gallons come from fuel transactions that carry a state. Miles are the trips started in the
          period, for the selected companies as a whole — not split by jurisdiction. An IFTA return
          needs the miles per state from your ELD alongside these gallons.
        </p>
      </div>

      {showCompanies ? (
        <section className="flex shrink-0 flex-col" aria-label="By company">
          <DataGridTable
            tableId="reports-ifta-by-company"
            toolbarVariant="standalone"
            flushToolbar
            renderToolbarLeft={() => (
              <SectionTitle
                title="By company"
                caption="IFTA is filed per carrier — file each company from its own row, not the totals above."
              />
            )}
            compactLayout
            autoHeight
            columns={companyColumns}
            data={companyRows}
            getRowId={(row) => row.company.uuid}
            isLoading={isFetching}
          />
        </section>
      ) : null}

      <section className="flex shrink-0 flex-col" aria-label="By jurisdiction">
        {noPurchases ? (
          <Empty className="mt-2 min-h-[360px] border border-dashed border-line">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <IconFuel aria-hidden />
              </EmptyMedia>
              <EmptyTitle>No fuel purchases in {periodName}</EmptyTitle>
              <EmptyDescription>
                The report reads fuel transactions that have a state. Import your fuel-card
                statement or add purchases on the Fuel page, then come back to this period.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="outline" asChild>
                <ScopedLink href="/fuel/transactions">Open fuel transactions</ScopedLink>
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <DataGridTable
            tableId="reports-ifta-by-state"
            toolbarVariant="standalone"
            flushToolbar
            renderToolbarLeft={() => (
              <SectionTitle
                title="By jurisdiction"
                caption="Fuel bought in each state, the biggest buyer first."
              />
            )}
            compactLayout
            autoHeight
            columns={columns}
            data={stateRows}
            getRowId={(row) => row.state}
            isLoading={isLoading || isFetching}
          />
        )}
      </section>
    </div>
  );
}
