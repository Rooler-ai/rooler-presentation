"use client";

import { SafetySummaryCard, SafetySummaryCardSkeleton, formatPoints } from "@/entities/safety";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";

import { useCrashSummaryQuery } from "../hooks/use-crash-queries";
import { formatCrashDay, inSmsBreakdownLine, notPreventableRemovedLine } from "../lib/crash-format";

/** Five cards in one row on a wide screen; fewer per row as the column narrows. */
const GRID = "grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-2";

/**
 * The five summary cards (`GET /safety/crashes/summary`; Figma 6058:89335):
 * the Violations board's card, plain figures — no tones, no pill.
 */
export function CrashSummaryCards() {
  const { data: summary, isPending, isError, refetch } = useCrashSummaryQuery();

  if (isPending) {
    return (
      <div className={GRID} aria-busy="true">
        {Array.from({ length: 5 }, (_, i) => (
          <SafetySummaryCardSkeleton key={i} size="lg" />
        ))}
      </div>
    );
  }
  if (isError || !summary) {
    return (
      <CompactErrorFallback
        message="Couldn't load the crash summary."
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <div className={GRID}>
      <SafetySummaryCard
        size="lg"
        label="Crashes in the SMS window"
        value={summary.in_sms ?? 0}
        sub={inSmsBreakdownLine(summary)}
      />
      <SafetySummaryCard
        size="lg"
        label="Crash points today"
        value={formatPoints(summary.points_today ?? 0)}
        sub={notPreventableRemovedLine(summary.not_preventable ?? 0)}
      />
      <SafetySummaryCard
        size="lg"
        label="Not preventable"
        value={summary.not_preventable ?? 0}
        sub={`${summary.eligible_open ?? 0} more look eligible`}
      />
      <SafetySummaryCard
        size="lg"
        label="Post-accident tests"
        value={`${summary.tests_on_time ?? 0} of ${summary.tests_required ?? 0}`}
        sub="required tests done in time"
      />
      <SafetySummaryCard
        size="lg"
        label="Accident register"
        value={summary.register_count ?? 0}
        sub={`recordable crashes since ${formatCrashDay(summary.register_since)}`}
      />
    </div>
  );
}
