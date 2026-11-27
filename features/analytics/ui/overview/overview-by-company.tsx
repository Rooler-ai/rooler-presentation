"use client";

import { formatMoney } from "@/shared/lib/format";

import type { CompanyPnlFigures } from "../../api/overview-pnl";
import { useCompanyPnlSummaryQuery } from "../../hooks/use-overview-pnl";
import type { AnalyticsPeriod } from "../../model/types";
import { ByCompanyTable, type ByCompanyColumn } from "../by-company-table";
import { formatPct } from "./pnl-format";

/** The hero's figures, then the unit-economics band's, per company. */
const PNL_BY_COMPANY_COLUMNS: ByCompanyColumn<CompanyPnlFigures>[] = [
  { id: "revenue", header: "Revenue", cell: (f) => formatMoney(f.totalRevenue) },
  { id: "expenses", header: "Expenses", cell: (f) => formatMoney(f.totalExpenses) },
  { id: "net", header: "Net profit", cell: (f) => formatMoney(f.net) },
  { id: "margin", header: "Margin", cell: (f) => formatPct(f.marginPct) },
  { id: "rpm", header: "RPM", cell: (f) => formatMoney(f.rpm) },
  { id: "cost-per-mile", header: "Cost / mile", cell: (f) => formatMoney(f.costPerMile) },
  { id: "profit-per-mile", header: "Profit / mile", cell: (f) => formatMoney(f.profitPerMile) },
  {
    id: "revenue-per-truck",
    header: "Revenue / truck",
    cell: (f) => formatMoney(f.revenuePerTruck),
  },
];

/**
 * The hero and the unit-economics band per selected company — under several
 * companies those two are the selection's sum. Shares the strip's summary
 * query (no extra request) and shows only when the response carries a split.
 */
export function OverviewByCompany({ period }: { period: AnalyticsPeriod }) {
  const { data } = useCompanyPnlSummaryQuery(period);
  return (
    <ByCompanyTable
      rows={data?.byCompany}
      columns={PNL_BY_COMPANY_COLUMNS}
      minWidth="min-w-[1000px]"
    />
  );
}
