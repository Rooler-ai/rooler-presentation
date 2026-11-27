"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";

import { Skeleton } from "@/shared/ui/components/skeleton";
import { LazyBoundary } from "@/shared/ui/error-boundary";

const DailyMilesChartChunk = dynamic(() => import("./daily-miles-chart"), {
  ssr: false,
  loading: () => <Skeleton className="h-[217px] w-full" />,
});

/**
 * Lazy Recharts chart — keeps the charts chunk out of the shared bundle. A chunk that fails to load
 * (deploy skew) is reported as this widget and marked in place (F065).
 */
export function DailyMilesChart(props: ComponentProps<typeof DailyMilesChartChunk>) {
  return (
    <LazyBoundary name="daily-miles-chart" className="h-[217px]">
      <DailyMilesChartChunk {...props} />
    </LazyBoundary>
  );
}
