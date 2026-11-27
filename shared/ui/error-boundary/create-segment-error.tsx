"use client";

import type { ReportTags } from "@/shared/lib/monitoring";

import { SegmentErrorFallback } from "./segment-error-fallback";
import { useBoundaryErrorReport } from "./use-boundary-error-report";

/** The props Next.js passes to a route `error.tsx`. */
export interface SegmentErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * Builds a domain `error.tsx` component (guide §2.5). Every segment boundary
 * has to report the error itself (a function component has no
 * `componentDidCatch`) and print the `digest · eventId` reference, so the
 * per-domain files are one line — `export default createSegmentError("fleet")`
 * — instead of a copy of `app/[org]/error.tsx` each.
 *
 * `boundary` is the segment name and becomes the `boundary` tag (F002).
 */
export function createSegmentError(boundary: string, tags?: ReportTags) {
  function SegmentError({ error, reset }: SegmentErrorProps) {
    // Reports once (no-op if a lower sink already did); server-forwarded errors
    // are not re-captured — onRequestError has them under the same digest.
    const { reference } = useBoundaryErrorReport(error, boundary, tags);

    return <SegmentErrorFallback className="h-full flex-1" onReset={reset} reference={reference} />;
  }
  SegmentError.displayName = `SegmentError(${boundary})`;
  return SegmentError;
}
