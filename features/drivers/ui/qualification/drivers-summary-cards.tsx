"use client";

import { SafetySummaryCard, SafetySummaryCardSkeleton } from "@/entities/safety";
import type { QualificationSummaryRead } from "@/shared/api/generated/models";

import { qualificationTone, safetyBandTone } from "../../lib/qualification";

const gridClass = "grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3";

/**
 * The five summary cards of the Drivers list (guide 15), on the Safety
 * boards' card. Every figure, line and level comes from the summary; a
 * count of zero reads neutral rather than in its alarm colour.
 */
export function DriversSummaryCards({
  summary,
}: {
  summary: QualificationSummaryRead | undefined;
}) {
  if (!summary) {
    return (
      <div className={gridClass} aria-busy>
        {Array.from({ length: 5 }, (_, index) => (
          <SafetySummaryCardSkeleton key={index} />
        ))}
      </div>
    );
  }

  const { drivers, cant_drive, overdue, due_soon, average_safety_score: score } = summary.cards;
  const levelTone = (value: number | null | undefined, level: string | null | undefined) =>
    value ? qualificationTone(level ?? undefined) : "neutral";

  return (
    <div className={gridClass}>
      <SafetySummaryCard label="Drivers" value={drivers.value ?? 0} sub={drivers.line || null} />
      <SafetySummaryCard
        label="Can’t drive"
        dot="danger"
        value={cant_drive.value ?? 0}
        tone={levelTone(cant_drive.value, cant_drive.level ?? "bad")}
        sub={cant_drive.line || null}
      />
      <SafetySummaryCard
        label="Overdue"
        dot="danger"
        value={overdue.value ?? 0}
        tone={levelTone(overdue.value, overdue.level ?? "bad")}
        sub={overdue.line || null}
      />
      <SafetySummaryCard
        label="Due soon"
        dot="warning"
        value={due_soon.value ?? 0}
        tone={levelTone(due_soon.value, due_soon.level ?? "soon")}
        sub={due_soon.line || null}
      />
      <SafetySummaryCard
        label="Average safety score"
        dot={
          score.value === null || score.value === undefined ? undefined : safetyBandTone(score.band)
        }
        value={score.value ?? "—"}
        tone={safetyBandTone(score.band)}
        sub={score.line || null}
      />
    </div>
  );
}
