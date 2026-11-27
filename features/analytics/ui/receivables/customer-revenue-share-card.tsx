"use client";

import { Cell, Pie, PieChart } from "recharts";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/components/card";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/shared/ui/components/chart";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { formatMoney } from "@/shared/lib/format";
import type { CustomerRevenueShare } from "../../api/receivables-factoring";
import { formatAnalyticsPeriodLabel } from "../../hooks/use-analytics";
import { useCustomerRevenueShareQuery } from "../../hooks/use-receivables-factoring";
import type { AnalyticsPeriod } from "../../model/types";
import type { ComponentProps } from "react";

import { ChartBoundary } from "../chart-boundary";
import { ReportErrorFallback } from "../report-error-fallback";

/** Named slices beyond this fold into a muted "Other". */
const MAX_SLICES = 5;

const SLICE_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
  "var(--color-chart-5)",
];

const chartConfig = { revenue: { label: "Revenue" } } satisfies ChartConfig;

interface Slice {
  key: string;
  name: string;
  revenue: number;
  /** null = the backend didn't provide a share — rendered as "—", not 0%. */
  sharePct: number | null;
  color: string;
}

/** Top customers keep their name and a chart color; the tail sums into "Other". */
const toSlices = (rows: CustomerRevenueShare[]): Slice[] => {
  const named = rows.slice(0, MAX_SLICES).map((row, index): Slice => ({
    key: row.customerId,
    name: row.name,
    revenue: row.revenue,
    sharePct: row.sharePct,
    color: SLICE_COLORS[index % SLICE_COLORS.length] ?? "var(--color-chart-1)",
  }));

  const tail = rows.slice(MAX_SLICES);
  if (!tail.length) return named;

  const knownShares = tail.map((row) => row.sharePct).filter((pct): pct is number => pct !== null);
  return [
    ...named,
    {
      key: "__other__",
      name: `Other (${tail.length})`,
      revenue: tail.reduce((sum, row) => sum + row.revenue, 0),
      sharePct: knownShares.length ? knownShares.reduce((sum, pct) => sum + pct, 0) : null,
      color: "var(--color-line)",
    },
  ];
};

const formatShare = (pct: number | null): string => (pct === null ? "—" : `${pct.toFixed(1)}%`);

function ShareTooltip({ active, payload }: { active?: boolean; payload?: { payload?: Slice }[] }) {
  const slice = payload?.[0]?.payload;
  if (!active || !slice) return null;
  return (
    <div className="grid min-w-[11rem] gap-1.5 rounded-lg border border-border/50 bg-background px-3 py-2 text-xs shadow-xl">
      <span className="font-medium text-foreground">{slice.name}</span>
      <div className="flex w-full items-center justify-between gap-6">
        <span className="text-muted-foreground">Revenue</span>
        <span className="font-mono font-medium tabular-nums text-foreground">
          {formatMoney(slice.revenue)}
        </span>
      </div>
      <div className="flex w-full items-center justify-between gap-6">
        <span className="text-muted-foreground">Share</span>
        <span className="font-mono font-medium tabular-nums text-foreground">
          {formatShare(slice.sharePct)}
        </span>
      </div>
    </div>
  );
}

/**
 * Revenue concentration donut: how much of the period's revenue each customer
 * carries. The legend doubles as the ranked list — customer, revenue, share.
 */
function CustomerRevenueShareCardContent({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useCustomerRevenueShareQuery(period);

  const slices = toSlices(data ?? []);
  const hasRevenue = slices.some((slice) => slice.revenue > 0);

  return (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>Customer revenue share</CardTitle>
        <CardDescription className="text-label-tertiary">
          Concentration check — are we sitting on one customer? ·{" "}
          {formatAnalyticsPeriodLabel(period)}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <Skeleton className="h-[240px] w-full" />
        ) : isError && data === undefined ? (
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        ) : !slices.length || !hasRevenue ? (
          <div className="flex h-[240px] items-center justify-center text-sm text-label-secondary">
            No customer revenue this period.
          </div>
        ) : (
          <div className="flex flex-col items-center gap-6 sm:flex-row">
            <ChartContainer config={chartConfig} className="aspect-square h-[220px] shrink-0">
              <PieChart>
                <ChartTooltip cursor={false} content={<ShareTooltip />} />
                <Pie
                  data={slices}
                  dataKey="revenue"
                  nameKey="name"
                  innerRadius={60}
                  outerRadius={95}
                  strokeWidth={2}
                  paddingAngle={2}
                >
                  {slices.map((slice) => (
                    <Cell key={slice.key} fill={slice.color} />
                  ))}
                </Pie>
              </PieChart>
            </ChartContainer>
            <ul className="flex w-full min-w-0 flex-1 flex-col gap-2">
              {slices.map((slice) => (
                <li key={slice.key} className="flex items-center gap-2 text-sm">
                  <span
                    aria-hidden
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span className="min-w-0 flex-1 truncate text-label">{slice.name}</span>
                  <span className="font-mono tabular-nums text-label-secondary">
                    {formatMoney(slice.revenue)}
                  </span>
                  <span className="w-14 text-right font-mono tabular-nums text-label-tertiary">
                    {formatShare(slice.sharePct)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** Boundary per widget (F068) — a render crash swaps in a same-height card. */
export default function CustomerRevenueShareCard(
  props: ComponentProps<typeof CustomerRevenueShareCardContent>,
) {
  return (
    <ChartBoundary
      name="customer-revenue-share-card-render"
      title="Customer revenue share"
      chartClassName="h-[240px]"
    >
      <CustomerRevenueShareCardContent {...props} />
    </ChartBoundary>
  );
}
