"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";

import { LazyBoundary } from "@/shared/ui/error-boundary";

const VehicleMapSurfaceChunk = dynamic(
  () => import("./vehicle-map-surface").then((mod) => mod.VehicleMapSurface),
  {
    ssr: false,
    loading: () => <div className="h-[343px] min-w-0 rounded-2xl bg-surface-tertiary" />,
  },
);

/**
 * Lazy `VehicleMapSurface` — keeps `react-map-gl/mapbox` + `mapbox-gl.css` out
 * of eagerly-loaded chunks (same treatment as the load trip map). The loading
 * fallback carries the caller's classes so the frame doesn't shift; a chunk
 * that fails to load (deploy skew) is reported and marked in the same frame (F065).
 */
export function VehicleMapSurface(props: ComponentProps<typeof VehicleMapSurfaceChunk>) {
  return (
    <LazyBoundary name="vehicle-map-surface" className="h-[343px] min-w-0 rounded-2xl">
      <VehicleMapSurfaceChunk {...props} />
    </LazyBoundary>
  );
}
