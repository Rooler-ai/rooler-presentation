"use client";

import { cn } from "@/shared/lib/cn";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";

import { analyticsReportErrorMessage } from "../lib/report-error";

interface ReportErrorFallbackProps {
  /** The failed query's `error` — a 403 gets the "no access" wording. */
  error: unknown;
  /** The failed query's `refetch` (or several of them). */
  onRetry: () => void;
  /** The narrower grant the report sits behind, if any (see `analyticsReportErrorMessage`). */
  permission?: string;
  /** Sizing only — e.g. the chart area's height, so the card keeps its footprint. */
  className?: string;
}

/**
 * What an analytics card shows in place of its body when its request failed:
 * the feature's one error block (`CompactErrorFallback` with
 * `analyticsReportErrorMessage` and a retry). A failed report must never read
 * as "$0", an empty table or an endless skeleton — an empty period and a
 * refused request are different answers.
 */
export function ReportErrorFallback({
  error,
  onRetry,
  permission,
  className,
}: ReportErrorFallbackProps) {
  return (
    <CompactErrorFallback
      message={analyticsReportErrorMessage(error, { permission })}
      onRetry={onRetry}
      /* The fallback truncates to one line; the message can be a sentence,
         so let it wrap and top-align the icon beside it. */
      className={cn("items-start [&>span]:overflow-visible [&>span]:whitespace-normal", className)}
    />
  );
}
