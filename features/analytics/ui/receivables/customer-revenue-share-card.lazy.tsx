"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { LazyBoundary } from "@/shared/ui/error-boundary";

const CustomerRevenueShareCardChunk = dynamic(() => import("./customer-revenue-share-card"), {
  ssr: false,
  loading: () => (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>Customer revenue share</CardTitle>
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
export function CustomerRevenueShareCard(
  props: ComponentProps<typeof CustomerRevenueShareCardChunk>,
) {
  return (
    <LazyBoundary name="customer-revenue-share-card" className="h-full">
      <CustomerRevenueShareCardChunk {...props} />
    </LazyBoundary>
  );
}
