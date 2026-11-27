"use client";

import { useEsignStats } from "@/entities/esign";
import { SafetySummaryCard, SafetySummaryCardSkeleton } from "@/entities/safety";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";

/** 240px cards as the frame (Figma 6431:113560); two to a row on a phone. */
const ROW = "grid grid-cols-2 gap-2 sm:flex sm:flex-wrap";
const CARD = "sm:w-60";

/**
 * The four cards over the tabs (`GET /esign/packages/stats`): the Safety
 * boards' large card, plain figures, the copy we had.
 */
export function EsignStatCards() {
  const { data: stats, isPending, isError, refetch } = useEsignStats();

  if (isPending) {
    return (
      <div className={ROW} aria-busy="true">
        {Array.from({ length: 4 }, (_, i) => (
          <SafetySummaryCardSkeleton key={i} size="lg" className={CARD} />
        ))}
      </div>
    );
  }
  if (isError || !stats) {
    return (
      <CompactErrorFallback
        message="Couldn't load the e-sign numbers."
        onRetry={() => void refetch()}
      />
    );
  }

  const overdue = stats.waiting_on_driver_overdue;

  return (
    <div className={ROW}>
      <SafetySummaryCard
        size="lg"
        className={CARD}
        label="Waiting on driver"
        value={stats.waiting_on_driver}
        sub={overdue > 0 ? `${overdue} waiting more than 2 days` : "None waiting more than 2 days"}
      />
      <SafetySummaryCard
        size="lg"
        className={CARD}
        label="Waiting on you"
        value={stats.waiting_on_you}
        sub="Leases need your countersignature"
      />
      <SafetySummaryCard
        size="lg"
        className={CARD}
        label="Completed"
        value={stats.completed}
        sub="Filed to Documents"
      />
      <SafetySummaryCard
        size="lg"
        className={CARD}
        label="Declined"
        value={stats.declined}
        sub="With the driver’s reason"
      />
    </div>
  );
}
