"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";

import { LazyBoundary } from "@/shared/ui/error-boundary";

const FleetMapChunk = dynamic(() => import("./fleet-map").then((mod) => mod.FleetMap), {
  ssr: false,
  loading: () => <div className="size-full bg-surface-tertiary" />,
});

/**
 * Lazy `FleetMap` — keeps `react-map-gl/mapbox` + `mapbox-gl.css` out of the
 * page's eager chunk, like the shared map surfaces. A chunk that fails to load
 * is reported and marked in place, inside the map card.
 */
export function FleetMap(props: ComponentProps<typeof FleetMapChunk>) {
  return (
    <LazyBoundary name="fleet-map" className="size-full">
      <FleetMapChunk {...props} />
    </LazyBoundary>
  );
}
