"use client";

import { useEffect } from "react";

import { breadcrumb, reportError, type ReportTags } from "@/shared/lib/monitoring";

export interface BoundaryErrorReport {
  /** Always undefined since the PostHog migration — kept for fallback compat. */
  eventId?: string;
  /** The server `digest`, when present — what `SegmentErrorFallback` prints as Reference. */
  reference?: string;
}

/**
 * An error forwarded from a Server Component carries a `digest` (and, in
 * production, a redacted fixed message). Next.js control-flow digests
 * (`NEXT_REDIRECT`, …) never reach a boundary, but are excluded for safety.
 */
const isServerForwarded = (error: { digest?: string }): boolean =>
  typeof error.digest === "string" && !error.digest.startsWith("NEXT_");

/**
 * The reporting half of a Next.js `error.tsx`. Route boundaries are function
 * components (no `componentDidCatch`), so the capture happens in an effect;
 * every segment boundary MUST do this itself — an `error.tsx` that only
 * renders swallows the error before `global-error` would have reported it.
 *
 * Goes through `reportError` so an error already sent by a lower sink (the
 * axios interceptor, a `ReportingBoundary`) is not sent twice. Server-forwarded
 * errors are not captured at all: `onRequestError` already has the real one,
 * and the client copy has the same message/stack for every server failure —
 * capturing it doubled each RSC error and merged them into one generic issue.
 * For those the `digest` alone is the reference.
 */
export function useBoundaryErrorReport(
  error: Error & { digest?: string },
  boundary: string,
  tags?: ReportTags,
): BoundaryErrorReport {
  useEffect(() => {
    if (isServerForwarded(error)) {
      breadcrumb("boundary", `${boundary}: server error ${error.digest}`, undefined, "error");
      return;
    }
    reportError(error, { tags: { boundary, ...tags } });
    // `tags` is an object literal at most call sites — keying the effect on it
    // would re-report on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [error, boundary]);

  return { reference: error.digest };
}
