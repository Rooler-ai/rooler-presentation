"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";

import { LazyBoundary } from "@/shared/ui/error-boundary";

const RouteMapSurfaceChunk = dynamic(
  () => import("./route-map-surface").then((mod) => mod.RouteMapSurface),
  {
    ssr: false,
    /*
     * `h-full` so the placeholder fills whatever box the caller framed — the
     * issue detail map is 340px (520px ultra-wide), and a hardcoded 280px here
     * would shift the layout the moment the real surface mounted. `min-h` keeps
     * the old size for callers whose parent is auto-height (features/edi's
     * tender panel frames at exactly 280px).
     */
    loading: () => <div className="h-full min-h-[280px] w-full rounded-xl bg-surface-tertiary" />,
  },
);

/**
 * Lazy `RouteMapSurface` — same treatment as `VehicleMapSurface`: keeps
 * `react-map-gl/mapbox` + `mapbox-gl.css` out of eagerly-loaded chunks.
 * A chunk that fails to load (deploy skew) is reported and marked in place
 * inside the same frame (F065).
 */
export function RouteMapSurface(props: ComponentProps<typeof RouteMapSurfaceChunk>) {
  return (
    <LazyBoundary name="route-map-surface" className="h-full min-h-[280px] w-full rounded-xl">
      <RouteMapSurfaceChunk {...props} />
    </LazyBoundary>
  );
}
