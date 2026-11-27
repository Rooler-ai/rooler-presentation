"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";

import { Skeleton } from "@/shared/ui/components/skeleton";
import { LazyBoundary } from "@/shared/ui/error-boundary";

const SafetyCostChartChunk = dynamic(() => import("./safety-cost-chart"), {
  ssr: false,
  loading: () => <Skeleton className="h-[320px] w-full rounded-xl" />,
});

/**
 * Recharts stays out of the tab's first bundle — same split as the other charts. A chunk that fails to load
 * (deploy skew) is reported as this widget and marked in place (F065).
 */
export function SafetyCostChart(props: ComponentProps<typeof SafetyCostChartChunk>) {
  return (
    <LazyBoundary name="safety-cost-chart" className="h-[320px] rounded-xl">
      <SafetyCostChartChunk {...props} />
    </LazyBoundary>
  );
}
