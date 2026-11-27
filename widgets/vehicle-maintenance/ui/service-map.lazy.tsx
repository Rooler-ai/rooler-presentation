"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";

import { LazyBoundary } from "@/shared/ui/error-boundary";

const ServiceMapChunk = dynamic(() => import("./service-map"), {
  ssr: false,
  loading: () => <div className="h-[223px] w-full rounded-2xl bg-surface-tertiary" />,
});

/**
 * Lazy Mapbox surface — keeps mapbox-gl out of eagerly-loaded chunks. A chunk
 * that fails to load (deploy skew) is reported and marked in the same frame (F065).
 */
export function ServiceMap(props: ComponentProps<typeof ServiceMapChunk>) {
  return (
    <LazyBoundary name="service-map" className="h-[223px] w-full rounded-2xl">
      <ServiceMapChunk {...props} />
    </LazyBoundary>
  );
}
