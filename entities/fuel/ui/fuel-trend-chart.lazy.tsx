"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";

import { Skeleton } from "@/shared/ui/components/skeleton";
import { LazyBoundary } from "@/shared/ui/error-boundary";

const FuelTrendChartChunk = dynamic(() => import("./fuel-trend-chart"), {
  ssr: false,
  loading: () => <Skeleton className="h-[240px] w-full" />,
});

/**
 * Lazy Recharts area chart — keeps the charts chunk out of the shared bundle. A chunk that fails to load
 * (deploy skew) is reported as this widget and marked in place (F065).
 */
export function FuelTrendChart(props: ComponentProps<typeof FuelTrendChartChunk>) {
  return (
    <LazyBoundary name="fuel-trend-chart" className="h-[240px]">
      <FuelTrendChartChunk {...props} />
    </LazyBoundary>
  );
}
