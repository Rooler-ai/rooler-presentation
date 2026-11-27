"use client";

import { SafetySummaryCard, SafetySummaryCardSkeleton } from "@/entities/safety";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";

import { useInspectionsBoardSummary } from "../hooks/use-board-queries";
import { summaryCards } from "../lib/board-text";

/** Five cards in one row on a wide screen; fewer per row as the column narrows. */
const GRID = "grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-2";

/**
 * The five summary cards (`GET /safety/inspections/summary`; Figma
 * 6481:122564): the Crashes board's large card — a 28px figure, the
 * out-of-service and points figures in the warning orange while above zero.
 */
export function InspectionsSummaryCards() {
  const { data, isPending, isError, refetch } = useInspectionsBoardSummary();

  if (isPending) {
    return (
      <div className={GRID} aria-busy="true">
        {Array.from({ length: 5 }, (_, i) => (
          <SafetySummaryCardSkeleton key={i} size="lg" />
        ))}
      </div>
    );
  }
  if (isError && !data) {
    return (
      <CompactErrorFallback
        message="Couldn't load the inspection summary."
        onRetry={() => void refetch()}
      />
    );
  }
  if (!data) return null;

  return (
    <div className={GRID}>
      {summaryCards(data).map((card) => (
        <SafetySummaryCard
          key={card.label}
          size="lg"
          label={card.label}
          value={card.value}
          sub={card.sub}
          tone={card.tone}
        />
      ))}
    </div>
  );
}
