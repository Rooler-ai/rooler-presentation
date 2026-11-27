"use client";

import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/shared/ui/components/chart";
import { formatMoney } from "@/shared/lib/format";
import { useDriverFleetExpensesQuery } from "../hooks/use-driver-fleet-expenses";

/** Work-order rows summed per day of the current month. */
const toDailyPoints = (
  rows: { date?: string | null; total_cost?: number | null }[],
): { day: string; expense: number }[] => {
  const byDay = new Map<number, number>();
  for (const row of rows) {
    if (!row.date) continue;
    const day = Number(row.date.slice(8, 10));
    if (!Number.isFinite(day)) continue;
    byDay.set(day, (byDay.get(day) ?? 0) + (row.total_cost ?? 0));
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => a - b)
    .map(([day, expense]) => ({ day: String(day), expense }));
};

/**
 * Single series, so the title carries the identity and the chart needs no
 * legend. `chart-5` is the ramp's red — the step derived from the design's
 * `#E34848` — rather than the default `chart-1` brand hue.
 */
const chartConfig = {
  expense: { label: "Expense", color: "var(--chart-5)" },
} satisfies ChartConfig;

/** Default export so the `.lazy` wrapper can `dynamic()` it. */
export default function DriverExpenseChart({ driverUuid }: { driverUuid: string }) {
  const { data } = useDriverFleetExpensesQuery(driverUuid);
  const points = toDailyPoints(data ?? []);

  return (
    // Fills its section so the row it shares with Assignments has no dead space
    // below the plot; 232px is the design's height and the floor.
    <ChartContainer config={chartConfig} className="aspect-auto h-full min-h-[232px] w-full">
      <AreaChart data={points} margin={{ left: 4, right: 12, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} minTickGap={8} />
        {/* Plain digits, no thousands separator — the design writes `1000`, not `1,000`. */}
        <YAxis tickLine={false} axisLine={false} tickMargin={8} width={44} />
        <ChartTooltip
          // The design's hover state is a dashed rule down to the point.
          cursor={{ stroke: "var(--color-expense)", strokeDasharray: "4 4" }}
          content={
            <ChartTooltipContent
              labelFormatter={(day) => `Day ${day}`}
              formatter={(value) => (
                <div className="flex w-full items-center justify-between gap-4">
                  <span className="text-muted-foreground">Expense</span>
                  <span className="font-mono font-medium tabular-nums text-foreground">
                    {formatMoney(Number(value))}
                  </span>
                </div>
              )}
            />
          }
        />
        {/* Gradient + `fillOpacity` reproduce the design's export exactly:
            a 1 → 0.1 ramp down the plot, the whole fill at 20%. */}
        <defs>
          <linearGradient id="fillDriverExpense" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-expense)" stopOpacity={1} />
            <stop offset="100%" stopColor="var(--color-expense)" stopOpacity={0.1} />
          </linearGradient>
        </defs>
        <Area
          dataKey="expense"
          type="natural"
          fill="url(#fillDriverExpense)"
          fillOpacity={0.2}
          stroke="var(--color-expense)"
          strokeWidth={2}
          activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--color-surface)" }}
        />
      </AreaChart>
    </ChartContainer>
  );
}
