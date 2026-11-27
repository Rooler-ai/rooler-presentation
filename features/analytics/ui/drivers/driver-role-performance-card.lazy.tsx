"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { LazyBoundary } from "@/shared/ui/error-boundary";

const DriverRolePerformanceCardChunk = dynamic(() => import("./driver-role-performance-card"), {
  ssr: false,
  loading: () => (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>Contract-type performance</CardTitle>
      </CardHeader>
      <CardContent>
        <Skeleton className="h-[240px] w-full" />
      </CardContent>
    </Card>
  ),
});

/**
 * Lazy Recharts widget — keeps the charts chunk out of the shared bundle. A chunk that fails to load
 * (deploy skew) is reported as this widget and marked in place (F065).
 */
export function DriverRolePerformanceCard(
  props: ComponentProps<typeof DriverRolePerformanceCardChunk>,
) {
  return (
    <LazyBoundary name="driver-role-performance-card" className="h-full">
      <DriverRolePerformanceCardChunk {...props} />
    </LazyBoundary>
  );
}
