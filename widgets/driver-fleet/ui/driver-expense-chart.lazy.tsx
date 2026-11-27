"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";

import { Skeleton } from "@/shared/ui/components/skeleton";
import { LazyBoundary } from "@/shared/ui/error-boundary";

const DriverExpenseChartChunk = dynamic(() => import("./driver-expense-chart"), {
  ssr: false,
  loading: () => <Skeleton className="h-[232px] w-full" />,
});

/**
 * Lazy Recharts widget — keeps the charts chunk out of the shared bundle. A chunk that fails to load
 * (deploy skew) is reported as this widget and marked in place (F065).
 */
export function DriverExpenseChart(props: ComponentProps<typeof DriverExpenseChartChunk>) {
  return (
    <LazyBoundary name="driver-expense-chart" className="h-[232px]">
      <DriverExpenseChartChunk {...props} />
    </LazyBoundary>
  );
}
