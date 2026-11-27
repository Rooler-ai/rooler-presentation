"use client";

import { cn } from "@/shared/lib/cn";
import type { AppSafetyInspectionsSchemasDriverInspectionsSummaryCard as SummaryCard } from "@/shared/api/generated/models";
import { Skeleton } from "@/shared/ui/components/skeleton";

import { formatCalendarDate, summaryToneClass } from "../model/driver-inspections-format";

export type InspectionSummaryCardsProps = {
  cards: readonly SummaryCard[];
  /** `YYYY-MM-DD` — the start of the 24-month window the cards count over. */
  windowStart?: string | null;
  isLoading?: boolean;
};

/**
 * The tab's five summary cards (Inspections, Inspection score, Violations, Out
 * of service, Last inspection) as the backend words them. The look follows the
 * detail pages' `StatTrendCard`, but the figure takes the card's `tone`
 * (green / amber / red), which that card has no slot for.
 */
export function InspectionSummaryCards({
  cards,
  windowStart,
  isLoading = false,
}: InspectionSummaryCardsProps) {
  return (
    <section className="@container flex flex-col gap-2 bg-surface p-3">
      <div className="grid grid-cols-2 gap-2 @2xl:grid-cols-3 @5xl:grid-cols-5">
        {isLoading
          ? Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} className="h-[104px] rounded-2xl" />
            ))
          : cards.map((card) => (
              <div
                key={card.label}
                className="flex min-w-0 flex-col gap-1 rounded-2xl border border-line bg-surface-card p-3"
              >
                <span className="truncate text-sm/6 font-medium text-label-secondary">
                  {card.label}
                </span>
                <span
                  className={cn(
                    "truncate text-[28px]/9 font-semibold tabular-nums",
                    summaryToneClass(card.tone),
                  )}
                >
                  {card.value ?? "—"}
                </span>
                {card.sub ? (
                  <span className="line-clamp-2 text-xs/5 text-label-tertiary">{card.sub}</span>
                ) : null}
              </div>
            ))}
      </div>
      {windowStart ? (
        <p className="text-xs/5 text-label-tertiary">
          Last 24 months from {formatCalendarDate(windowStart)}
        </p>
      ) : null}
    </section>
  );
}
