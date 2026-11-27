"use client";

import { StatsGrid } from "@/shared/ui";
import { Card, CardContent } from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  IconCreditCard02,
  IconCurrencyDollar,
  IconPieChart01,
  IconTrendUp01,
} from "@/shared/ui/icons";
import { formatMoney } from "@/shared/lib/format";
import { periodTrendCaption } from "../../hooks/use-analytics";
import { useCompanyPnlSummaryWithPrevQuery } from "../../hooks/use-overview-pnl";
import { trendChange, trendChangePt } from "../../lib/trend";
import type { AnalyticsPeriod } from "../../model/types";
import { formatPct } from "./pnl-format";
import { ReportErrorFallback } from "../report-error-fallback";

/**
 * Where the hero's figures come from — the Dispatch tab's Revenue is another
 * report, and the same week showing two revenues needs saying once.
 */
const HINTS = {
  revenue:
    "From the operating P&L report of the selected companies for the period. The Dispatch tab's Revenue comes from the dispatch summary and can differ.",
  expenses:
    "Expenses booked in the period, shown as a negative figure. A red arrow means more was spent than in the period compared.",
  net: "Revenue less expenses, as the operating P&L report states it.",
  margin: "Net profit as a share of revenue. The change is in percentage points.",
} as const;

/** Hero: Revenue / Expenses / Net profit / Operating margin with vs-last trends. */
export function OverviewHero({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useCompanyPnlSummaryWithPrevQuery(period);
  const changeCaption = periodTrendCaption(period);

  // A failed request is not a loading one — without this the row stayed a skeleton.
  if (isError && !data) {
    return (
      <Card className="rounded-xl">
        <CardContent>
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        </CardContent>
      </Card>
    );
  }

  if (isPending || !data?.current) {
    return (
      <div className="grid grid-cols-2 min-[1200px]:grid-cols-4 gap-px border border-line rounded-xl overflow-hidden">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-[104px] rounded-none" />
        ))}
      </div>
    );
  }

  const { current, previous } = data;
  return (
    <StatsGrid
      stats={[
        {
          title: "Revenue",
          value: formatMoney(current.totalRevenue),
          change: trendChange(current.totalRevenue, previous?.totalRevenue),
          changeCaption,
          hint: HINTS.revenue,
          icon: <IconCurrencyDollar />,
        },
        {
          title: "Expenses",
          value: formatMoney(current.totalExpenses),
          change: trendChange(current.totalExpenses, previous?.totalExpenses),
          changeCaption,
          hint: HINTS.expenses,
          icon: <IconCreditCard02 />,
        },
        {
          title: "Net profit",
          value: formatMoney(current.net),
          change: trendChange(current.net, previous?.net),
          changeCaption,
          hint: HINTS.net,
          icon: <IconTrendUp01 />,
        },
        {
          title: "Operating margin",
          value: formatPct(current.marginPct),
          change: trendChangePt(current.marginPct, previous?.marginPct),
          changeCaption,
          hint: HINTS.margin,
          icon: <IconPieChart01 />,
        },
      ]}
    />
  );
}
