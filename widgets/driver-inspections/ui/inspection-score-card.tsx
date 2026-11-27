"use client";

import type { InspectionScoreBreakdown } from "@/shared/api/generated/models";
import { DetailSideCard, DetailSideCardRow } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";

import { formatCalendarDate, formatPoints } from "../model/driver-inspections-format";

/** "Points per inspection" runs past the card's default 132px label column. */
const LABEL_WIDTH = "w-[160px]";

export type InspectionScoreCardProps = {
  score: InspectionScoreBreakdown | undefined;
  isLoading?: boolean;
};

/**
 * "How the score adds up" — the inspection source of the driver's safety
 * score: points ÷ weighted inspections → points per inspection → score, each
 * step in the backend's own words, then when it next changes on its own and
 * the notes on how points are counted.
 */
export function InspectionScoreCard({ score, isLoading = false }: InspectionScoreCardProps) {
  return (
    <DetailSideCard title="How the score adds up">
      {isLoading || !score ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-5 w-3/4" />
        </div>
      ) : (
        <>
          {score.label ? <p className="text-sm text-label-secondary">{score.label}</p> : null}
          <DetailSideCardRow labelClassName={LABEL_WIDTH} label="Points">
            {formatPoints(score.points)}
          </DetailSideCardRow>
          <DetailSideCardRow labelClassName={LABEL_WIDTH} label="Weighted inspections">
            {score.weighted_inspections}
          </DetailSideCardRow>
          {score.points_per_inspection != null ? (
            <DetailSideCardRow labelClassName={LABEL_WIDTH} label="Points per inspection">
              {formatPoints(score.points_per_inspection)}
            </DetailSideCardRow>
          ) : null}
          <DetailSideCardRow labelClassName={LABEL_WIDTH} label="Inspection score">
            {score.score ?? "—"}
          </DetailSideCardRow>
          {score.safety_score != null ? (
            <DetailSideCardRow labelClassName={LABEL_WIDTH} label="Safety score">
              {score.safety_score}
            </DetailSideCardRow>
          ) : null}

          <Lines
            lines={[score.points_text, score.weighted_text, score.ppi_text, score.score_text]}
          />

          {score.next_change_text || score.next_change_on ? (
            <div className="rounded-xl bg-surface-secondary px-3 py-2 text-sm text-label">
              {score.next_change_text ??
                `Changes on ${formatCalendarDate(score.next_change_on)}${
                  score.next_change_score != null ? ` to ${score.next_change_score}` : ""
                }.`}
            </div>
          ) : null}

          {score.notes?.length ? (
            <ul className="flex list-disc flex-col gap-1 pl-4 text-xs/5 text-label-tertiary">
              {score.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          ) : null}
        </>
      )}
    </DetailSideCard>
  );
}

function Lines({ lines }: { lines: (string | null | undefined)[] }) {
  const shown = lines.filter((line): line is string => Boolean(line));
  if (shown.length === 0) return null;
  return (
    <div className="flex flex-col gap-1 text-sm text-label-secondary">
      {shown.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );
}
