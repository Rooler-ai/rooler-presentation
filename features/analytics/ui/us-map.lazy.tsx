"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { LazyBoundary } from "@/shared/ui/error-boundary";

const USMapChunk = dynamic(() => import("./us-map"), {
  ssr: false,
  loading: () => (
    <Card className="gap-4 h-full rounded-xl">
      <CardHeader>
        <CardTitle>Market analysis</CardTitle>
      </CardHeader>
      <CardContent>
        <Skeleton className="h-[360px] w-full" />
      </CardContent>
    </Card>
  ),
});

/**
 * Lazy US map — ~37K of inline SVG path data stays out of the initial chunk. A chunk that fails to load
 * (deploy skew) is reported as this widget and marked in place (F065).
 */
export function USMap(props: ComponentProps<typeof USMapChunk>) {
  return (
    <LazyBoundary name="us-map" className="h-full">
      <USMapChunk {...props} />
    </LazyBoundary>
  );
}
