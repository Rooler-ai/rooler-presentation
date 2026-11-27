"use client";

import { StatsGrid } from "@/shared/ui";
import { Card, CardContent } from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  IconContainer,
  IconCurrencyDollar,
  IconMarkerPin04,
  IconTrendUp01,
} from "@/shared/ui/icons";
import { formatMiles, formatMoney } from "@/shared/lib/format";
import { periodTrendCaption, usePeriodKpisQuery } from "../hooks/use-analytics";
import { trendChange } from "../lib/trend";
import type { AnalyticsPeriod, KpiSnapshot } from "../model/types";
import { ByCompanyTable, type ByCompanyColumn } from "./by-company-table";
import { ReportErrorFallback } from "./report-error-fallback";

/**
 * Where these figures come from — the Overview tab's Revenue is another
 * report (the operating P&L), and a reader who sees two different revenues
 * for one week deserves to be told why.
 */
const DISPATCH_HINT =
  "From the dispatch summary report for the selected period and companies. The Overview tab's Revenue comes from the operating P&L report and can differ.";

/** The KPI figures per selected company, in the cards' order. */
const KPI_BY_COMPANY_COLUMNS: ByCompanyColumn<KpiSnapshot>[] = [
  { id: "revenue", header: "Revenue", cell: (kpi) => formatMoney(kpi.revenue) },
  { id: "miles", header: "Miles", cell: (kpi) => formatMiles(kpi.miles) },
  { id: "rpm", header: "RPM", cell: (kpi) => formatMoney(kpi.rpm) },
  { id: "loads", header: "Loads", cell: (kpi) => kpi.loads.toLocaleString("en-US") },
];

/**
 * Revenue / Miles / RPM / Loads with vs-last trends. Over several companies the
 * cards are the selection's sum and a "By company" table splits them.
 */
export function KpiRow({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = usePeriodKpisQuery(period);
  const changeCaption = periodTrendCaption(period);

  // A failed request is not a loading one: without this the row stayed a
  // skeleton forever (the four requests cannot all be pending and failed).
  if (isError && !data) {
    return (
      <Card className="rounded-xl">
        <CardContent>
          <ReportErrorFallback error={error} onRetry={refetch} />
        </CardContent>
      </Card>
    );
  }

  if (isPending || !data) {
    return (
      <div className="grid grid-cols-2 min-[1200px]:grid-cols-4 gap-px border border-border rounded-xl overflow-hidden">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-[104px] rounded-none" />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <StatsGrid
        stats={[
          {
            title: "Revenue",
            value: formatMoney(data.revenue),
            change: trendChange(data.revenue, data.prev.revenue),
            changeCaption,
            hint: DISPATCH_HINT,
            icon: <IconCurrencyDollar />,
          },
          {
            title: "Miles",
            value: formatMiles(data.miles),
            change: trendChange(data.miles, data.prev.miles),
            changeCaption,
            hint: "Miles driven on the loads of the period, from the dispatch summary report.",
            icon: <IconMarkerPin04 />,
          },
          {
            title: "RPM",
            value: formatMoney(data.rpm),
            change: trendChange(data.rpm, data.prev.rpm),
            changeCaption,
            hint: "Revenue per mile: the period's revenue over its miles. A dash means no miles were driven.",
            icon: <IconTrendUp01 />,
          },
          {
            title: "Loads",
            value: String(data.loads),
            change: trendChange(data.loads, data.prev.loads),
            changeCaption,
            hint: "Loads in the period, every status counted (the funnel below splits them).",
            icon: <IconContainer />,
          },
        ]}
      />
      <ByCompanyTable rows={data.byCompany} columns={KPI_BY_COMPANY_COLUMNS} />
    </div>
  );
}
