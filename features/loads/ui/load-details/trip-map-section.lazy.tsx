"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/cn";
import { LazyBoundary } from "@/shared/ui/error-boundary";

const DEFAULT_HEIGHT = "h-[340px] min-[1921px]:h-[520px]";

const TripMapSectionChunk = dynamic(
  () => import("./trip-map-section").then((mod) => mod.TripMapSection),
  {
    ssr: false,
    loading: () => (
      <div
        className={cn(
          "trip-map relative overflow-hidden rounded-xl border border-line bg-surface-tertiary",
          DEFAULT_HEIGHT,
        )}
      />
    ),
  },
);

/**
 * Lazy `TripMapSection` — keeps `react-map-gl/mapbox` + `mapbox-gl.css` out of
 * eagerly-loaded chunks; the map bundle downloads only when a map actually
 * renders. The loading fallback mirrors the map container's frame (same height
 * classes as the component's own fallback state) so layout does not shift; a
 * chunk that fails to load (deploy skew) is reported and marked in that frame (F065).
 *
 * The loading slot of `next/dynamic` cannot see props, so a caller that passes
 * `heightClassName` gets the default placeholder clipped to its height.
 */
export function TripMapSection(props: ComponentProps<typeof TripMapSectionChunk>) {
  const height = props.heightClassName ?? DEFAULT_HEIGHT;
  const chunk = <TripMapSectionChunk {...props} />;
  return (
    <LazyBoundary name="trip-map-section" className={cn("rounded-xl", height)}>
      {/* The loading slot is fixed at the default height, so a caller with
          its own height clips it to that height — the card around the map
          must not grow and shrink back as the chunk arrives. */}
      {props.heightClassName ? (
        <div className={cn("relative overflow-hidden", height)}>{chunk}</div>
      ) : (
        chunk
      )}
    </LazyBoundary>
  );
}
