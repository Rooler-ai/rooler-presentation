"use client";

import { SafetySummaryCard, SafetySummaryCardSkeleton } from "@/entities/safety";
import { formatMoney } from "@/shared/lib/format";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";

import { useDisputesSummaryQuery } from "../../hooks/use-disputes-queries";

/** Five cards in one row on a wide screen; fewer per row as the column narrows. */
const GRID = "grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-2";

/**
 * The five summary cards (`GET /safety/disputes/summary`; Figma 6255:101563):
 * the Crashes board's card, plain figures — no tones.
 */
export function DisputesSummaryCards() {
  const { data: summary, isPending, isError, refetch } = useDisputesSummaryQuery();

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
        message="Couldn't load the disputes summary."
        onRetry={() => void refetch()}
      />
    );
  }

  const cases = summary.legal_cases_ytd ?? 0;
  const days = summary.avg_days_to_decision;

  return (
    <div className={GRID}>
      <SafetySummaryCard
        size="lg"
        label="Open disputes"
        value={summary.open}
        sub={`${summary.open_dataqs} in DataQs · ${summary.open_court} in court`}
      />
      <SafetySummaryCard
        size="lg"
        label="Points at stake"
        value={summary.points_at_stake}
        sub="SMS points today on open disputes"
      />
      <SafetySummaryCard
        size="lg"
        label="Won"
        value={`${summary.won} of ${summary.decided}`}
        sub={`${summary.points_removed} points no longer counting`}
      />
      <SafetySummaryCard
        size="lg"
        label="Time to a decision"
        value={days === null || days === undefined ? "—" : `${Math.round(days)} days`}
        sub="average of the last 3 · FMCSA says crash reviews take about 90"
      />
      <SafetySummaryCard
        size="lg"
        label="Legal fees this year"
        value={formatMoney(summary.legal_fees_ytd ?? "0")}
        sub={
          cases > 0
            ? `${cases} ${cases === 1 ? "case" : "cases"}${summary.legal_firm ? ` with ${summary.legal_firm}` : ""}`
            : "No court cases this year"
        }
      />
    </div>
  );
}
