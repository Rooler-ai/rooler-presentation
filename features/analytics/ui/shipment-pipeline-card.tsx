"use client";

import { format } from "date-fns";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/components/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  type ChartConfig,
} from "@/shared/ui/components/chart";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { formatMoney, parseIsoDate } from "@/shared/lib/format";
import type { ShipmentPipelinePoint } from "../api/shipment-pipeline";
import { useShipmentPipelineQuery } from "../hooks/use-shipment-pipeline";
import { TooltipRow } from "./chart-format";
import { ChartBoundary } from "./chart-boundary";
import { ReportErrorFallback } from "./report-error-fallback";

const chartConfig = {
  pickups: { label: "Pickups", color: "var(--chart-1)" },
  deliveries: { label: "Dropoffs", color: "var(--chart-2)" },
} satisfies ChartConfig;

function PipelineTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload?: ShipmentPipelinePoint & { tick: string; day: string } }[];
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  return (
    <div className="grid min-w-[12rem] gap-1.5 rounded-lg border border-border/50 bg-background px-3 py-2 text-xs shadow-xl">
      <span className="font-medium text-foreground">{point.day}</span>
      <TooltipRow label="Pickups" value={String(point.pickups)} />
      <TooltipRow label="Pickup value" value={formatMoney(point.pickupValue)} />
      <div className="my-0.5 h-px bg-border/50" />
      <TooltipRow label="Dropoffs" value={String(point.deliveries)} />
      <TooltipRow label="Dropoff value" value={formatMoney(point.deliveryValue)} />
    </div>
  );
}

/**
 * Scheduled pickups vs dropoffs per day, side by side over the coming two
 * weeks. The only forward-looking widget on the dashboard — its window runs
 * from today, not from the selected period, so it takes no `period` prop.
 */
function ShipmentPipelineCardContent() {
  const { data, isPending, isError, error, refetch } = useShipmentPipelineQuery();

  const points = (data ?? []).map((point) => {
    const day = parseIsoDate(point.date);
    return {
      ...point,
      tick: day ? format(day, "EEE d") : point.date,
      day: day ? format(day, "EEE, MMM d") : point.date,
    };
  });
  const hasActivity = points.some((point) => point.pickups > 0 || point.deliveries > 0);

  return (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>Shipment pipeline</CardTitle>
        <CardDescription className="text-label-tertiary">
          Scheduled pickups &amp; dropoffs — next 14 days
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <Skeleton className="h-[260px] w-full" />
        ) : isError && data === undefined ? (
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        ) : !hasActivity ? (
          <div className="flex h-[260px] items-center justify-center text-sm text-label-secondary">
            No pickups or dropoffs scheduled for the next 14 days.
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="h-[260px] w-full aspect-auto">
            <BarChart data={points} margin={{ left: 12, right: 12 }}>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="tick"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={12}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                width={32}
                allowDecimals={false}
              />
              <ChartTooltip cursor={false} content={<PipelineTooltip />} />
              <Bar
                dataKey="pickups"
                fill="var(--color-pickups)"
                radius={[4, 4, 0, 0]}
                maxBarSize={18}
              />
              <Bar
                dataKey="deliveries"
                fill="var(--color-deliveries)"
                radius={[4, 4, 0, 0]}
                maxBarSize={18}
              />
              <ChartLegend content={<ChartLegendContent />} />
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}

/** Boundary per widget (F068) — a render crash swaps in a same-height card. */
export default function ShipmentPipelineCard() {
  return (
    <ChartBoundary
      name="shipment-pipeline-card-render"
      title="Shipment pipeline"
      chartClassName="h-[260px]"
    >
      <ShipmentPipelineCardContent />
    </ChartBoundary>
  );
}
