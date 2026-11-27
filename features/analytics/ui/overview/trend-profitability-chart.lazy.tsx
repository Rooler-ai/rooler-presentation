"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { LazyBoundary } from "@/shared/ui/error-boundary";

const TrendProfitabilityChartChunk = dynamic(() => import("./trend-profitability-chart"), {
  ssr: false,
  loading: () => (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>Profitability by pay period</CardTitle>
      </CardHeader>
      <CardContent>
        <Skeleton className="h-[260px] w-full" />
      </CardContent>
    </Card>
  ),
});

/**
 * Lazy Recharts widget — keeps the charts chunk out of the shared bundle. A chunk that fails to load
 * (deploy skew) is reported as this widget and marked in place (F065).
 */
export function TrendProfitabilityChart(
  props: ComponentProps<typeof TrendProfitabilityChartChunk>,
) {
  return (
    <LazyBoundary name="trend-profitability-chart" className="h-full">
      <TrendProfitabilityChartChunk {...props} />
    </LazyBoundary>
  );
}
