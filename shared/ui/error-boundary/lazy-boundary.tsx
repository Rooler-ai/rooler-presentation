"use client";

import type { ReactNode } from "react";

import { ReportingBoundary } from "./reporting-boundary";

export interface LazyBoundaryProps {
  /** The chunk / widget name — `boundary` tag on the event. */
  name: string;
  children: ReactNode;
  /** Sizes the fallback (e.g. the chart's `h-64`) so the page doesn't jump. */
  className?: string;
}

/**
 * Boundary for `next/dynamic` chunks. A deploy while a tab is open rejects the
 * import (ChunkLoadError) — nothing a re-render fixes, so the fallback offers
 * only "Reload"; `beforeSend` groups those under `chunk-load-error` with the
 * `deploy_skew` tag (F065).
 */
export function LazyBoundary({ name, children, className }: LazyBoundaryProps) {
  return (
    <ReportingBoundary name={name} variant="compact" fallbackClassName={className}>
      {children}
    </ReportingBoundary>
  );
}
