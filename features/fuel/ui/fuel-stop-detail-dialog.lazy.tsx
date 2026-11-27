"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";

import { LazyBoundary } from "@/shared/ui/error-boundary";

/**
 * Lazy `FuelStopDetailDialog` — keeps recharts and the Mapbox surface out of
 * the fuel page's eager chunk; both download only once a stop is opened.
 * A closed dialog renders nothing, so no loading fallback is needed.
 */
const FuelStopDetailDialogChunk = dynamic(
  () => import("./fuel-stop-detail-dialog").then((mod) => mod.FuelStopDetailDialog),
  { ssr: false },
);

export function FuelStopDetailDialog(props: ComponentProps<typeof FuelStopDetailDialogChunk>) {
  return (
    <LazyBoundary name="fuel-stop-detail-dialog">
      <FuelStopDetailDialogChunk {...props} />
    </LazyBoundary>
  );
}
