"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";

import { Skeleton } from "@/shared/ui/components/skeleton";
import { LazyBoundary } from "@/shared/ui/error-boundary";

const FuelUsageDonutChunk = dynamic(() => import("./fuel-usage-donut"), {
  ssr: false,
  loading: () => <Skeleton className="size-full" />,
});

/**
 * Lazy Recharts donut — keeps the charts chunk out of the shared bundle. A chunk that fails to load
 * (deploy skew) is reported as this widget and marked in place (F065).
 */
export function FuelUsageDonut(props: ComponentProps<typeof FuelUsageDonutChunk>) {
  return (
    <LazyBoundary name="fuel-usage-donut" className="size-full">
      <FuelUsageDonutChunk {...props} />
    </LazyBoundary>
  );
}
