"use client";

import { Card, CardContent, CardHeader } from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { formatMoney } from "@/shared/lib/format";
import { useShowCompanyColumn } from "@/shared/ui";
import {
  useCompanyPnlSummaryQuery,
  useFleetTruckPnlQuery,
  useUnassignedCompanyChargesQuery,
  useUnassignedExpensesQuery,
} from "../../hooks/use-overview-pnl";
import type { AnalyticsPeriod } from "../../model/types";
import { reportFailure } from "../../lib/report-failure";
import { unassignedByCompany, type UnassignedMoneyFigures } from "../../lib/unassigned-by-company";
import { ByCompanyTable, type ByCompanyColumn } from "../by-company-table";
import { ReportErrorFallback } from "../report-error-fallback";

function MoneyRow({ title, caption, total }: { title: string; caption: string; total: number }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-[10px] bg-surface-card px-3.5 py-3">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[13px] font-medium text-label">{title}</span>
        <span className="truncate text-xs text-label-tertiary">{caption}</span>
      </div>
      <span className="shrink-0 text-lg font-semibold tabular-nums text-label">
        {formatMoney(total)}
      </span>
    </div>
  );
}

const UNASSIGNED_BY_COMPANY_COLUMNS: ByCompanyColumn<UnassignedMoneyFigures>[] = [
  { id: "expenses", header: "Expenses", cell: (f) => formatMoney(f.expenses) },
  { id: "charges", header: "Charges", cell: (f) => formatMoney(f.charges) },
];

const itemsCaption = (count: number, what: string): string =>
  count === 0 ? `no ${what} this period` : `${count} ${count === 1 ? "item" : "items"} · ${what}`;

/**
 * Unassigned money — expenses and company charges tied to no truck, merged
 * into one card (the reason truck totals ≠ company totals), plus the
 * reconciliation line: truck P&L sum vs the company net. The line hides when
 * either side of the equation is missing. Over several companies the rows
 * are split per company (each row names its own).
 */
export function UnassignedMoneyCard({ period }: { period: AnalyticsPeriod }) {
  const expenses = useUnassignedExpensesQuery(period);
  const charges = useUnassignedCompanyChargesQuery(period);
  // Both queries are shared with the table / hero — react-query dedupes them.
  const fleet = useFleetTruckPnlQuery(period);
  const summary = useCompanyPnlSummaryQuery(period);

  const isPending = expenses.isPending || charges.isPending;
  // A total over a failed list would read "$0 · 0 items" — a real-looking figure.
  const failure = reportFailure([expenses, charges]);

  const expenseRows = expenses.data ?? [];
  const chargeRows = charges.data ?? [];
  // FE-computed card totals coerce missing money to 0 (BAC-331 null rule).
  const expensesTotal = expenseRows.reduce((sum, row) => sum + (row.amount ?? 0), 0);
  const chargesTotal = chargeRows.reduce((sum, row) => sum + (row.amount ?? 0), 0);

  const truckPnlSum = fleet.data?.length
    ? fleet.data.reduce((sum, truck) => sum + (truck.pnl ?? 0), 0)
    : null;
  const companyNet = summary.data?.net ?? null;
  const showCompanies = useShowCompanyColumn();

  return (
    <Card className="h-full rounded-xl">
      <CardHeader className="space-y-0.5">
        <h3 className="text-[15px] font-semibold text-label">Unassigned money</h3>
        <p className="text-xs text-label-tertiary">
          Not tied to any truck — why truck totals ≠ company totals
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-3.5">
        {isPending ? (
          <div className="flex flex-col gap-2.5">
            <Skeleton className="h-16 w-full rounded-[10px]" />
            <Skeleton className="h-16 w-full rounded-[10px]" />
          </div>
        ) : failure ? (
          <ReportErrorFallback error={failure.error} onRetry={failure.retry} />
        ) : (
          <div className="flex flex-col gap-2.5">
            <MoneyRow
              title="Expenses"
              caption={itemsCaption(expenseRows.length, "fuel, tolls, insurance…")}
              total={expensesTotal}
            />
            <MoneyRow
              title="Charges"
              caption={itemsCaption(chargeRows.length, "company charges without a truck ref")}
              total={chargesTotal}
            />
          </div>
        )}
        {showCompanies && !isPending && !failure ? (
          <ByCompanyTable
            rows={unassignedByCompany(expenseRows, chargeRows)}
            columns={UNASSIGNED_BY_COMPANY_COLUMNS}
          />
        ) : null}
        {truckPnlSum !== null && companyNet !== null && (
          <p className="border-t border-line pt-2.5 text-xs leading-relaxed text-label-tertiary">
            Truck P&amp;L above sums to{" "}
            <b className="font-semibold text-label">{formatMoney(truckPnlSum)}</b>; after unassigned
            money {showCompanies ? "the selected companies net" : "the company nets"}{" "}
            <b className="font-semibold text-label">{formatMoney(companyNet)}</b>.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
