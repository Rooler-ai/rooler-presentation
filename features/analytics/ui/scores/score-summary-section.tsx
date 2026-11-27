"use client";

import type { ScoreSummary } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { StatsGrid } from "@/shared/ui";
import { Card, CardContent } from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import {
  IconCalendar,
  IconPercent02,
  IconShieldTick,
  IconUserPlus01,
  IconUsers01,
} from "@/shared/ui/icons";

import { mapByCompany } from "../../api/by-company";
import { useScoreSummaryQuery } from "../../hooks/use-scores-analytics";
import { analyticsReportErrorMessage } from "../../lib/report-error";
import {
  formatCoverage,
  formatScore,
  formatScoreChange,
  notEnoughMessage,
  SCORE_METRIC_SUBJECT,
  scoreChangeTrend,
  summaryHeadline,
} from "../../lib/scores";
import type { ScoreMetric, ScoreSubject } from "../../model/scores";
import type { AnalyticsPeriod } from "../../model/types";
import { ByCompanyTable, type ByCompanyColumn } from "../by-company-table";
import { ScoreBandsBar } from "./score-band-badge";
import { ScoresNotYetCard } from "./scores-not-yet";

const SUBJECT_SINGULAR: Record<ScoreSubject, string> = {
  drivers: "driver",
  trucks: "truck",
  hires: "hire",
};

const byCompanyColumns = (subject: ScoreSubject): ByCompanyColumn<ScoreSummary>[] => [
  {
    id: "mean",
    header: "Average",
    cell: (s) => (s.mean == null ? notEnoughMessage(subject) : formatScore(s.mean)),
  },
  { id: "scored", header: "Scored", cell: (s) => `${s.n} of ${s.total}` },
  { id: "coverage", header: "Coverage", cell: (s) => formatCoverage(s.coverage) ?? "--" },
  { id: "green", header: "Good", cell: (s) => (s.bands ? s.bands.green : "--") },
  { id: "amber", header: "Fair", cell: (s) => (s.bands ? s.bands.amber : "--") },
  { id: "red", header: "Poor", cell: (s) => (s.bands ? s.bands.red : "--") },
  { id: "change", header: "Change in 30 days", cell: (s) => formatScoreChange(s.change) },
];

/**
 * The selected score on the latest day of the picked period: the average,
 * how many are scored out of how many, coverage, the bands and the change
 * against 30 days earlier. Under 5 scored the backend sends no average: the
 * card says "Not enough … yet" with the count, never a 0.
 */
export function ScoreSummarySection({
  metric,
  period,
}: {
  metric: ScoreMetric;
  period: AnalyticsPeriod;
}) {
  const { data, isPending, isError, error, refetch } = useScoreSummaryQuery(metric, period);
  const subject = SCORE_METRIC_SUBJECT[metric];

  if (isPending) {
    return (
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line min-[1200px]:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-[104px] rounded-none" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <Card className="rounded-xl">
        <CardContent>
          <CompactErrorFallback
            message={analyticsReportErrorMessage(error)}
            onRetry={() => void refetch()}
            className="items-start [&>span]:overflow-visible [&>span]:whitespace-normal"
          />
        </CardContent>
      </Card>
    );
  }

  const headline = summaryHeadline(data, subject);
  if (headline.kind === "empty") return <ScoresNotYetCard />;

  const coverage = formatCoverage(data.coverage);
  const isHiring = metric === "hiring";

  return (
    <div className="flex flex-col gap-3">
      <StatsGrid
        stats={[
          {
            title: "Average score",
            value: headline.kind === "mean" ? formatScore(headline.mean) : "--",
            change: headline.kind === "mean" ? scoreChangeTrend(data.change) : null,
            changeCaption: "vs 30 days earlier",
            noChangeCaption:
              headline.kind === "too-few"
                ? headline.message
                : "No score 30 days earlier to compare with",
            hint: `The average over every scored ${SUBJECT_SINGULAR[subject]}. It needs at least 5 scored ${subject}, so no single person or truck can be singled out.`,
            icon: <IconShieldTick />,
          },
          {
            title: "Scored",
            value: `${data.n} of ${data.total}`,
            change: null,
            noChangeCaption: `${subject[0]!.toUpperCase()}${subject.slice(1)} with a score`,
            hint: isHiring
              ? "Hires in the 90 days up to the end of the period that have a hiring score."
              : `The ${subject} with enough data for a score, out of all the ${subject} we track.`,
            icon: <IconUsers01 />,
          },
          {
            title: "Coverage",
            value: coverage ?? "--",
            change: null,
            noChangeCaption: coverage ? `Share of ${subject} with a score` : "Nothing tracked yet",
            icon: <IconPercent02 />,
          },
          isHiring
            ? {
                title: "Hires with no company",
                value: String(data.unassigned_count ?? 0),
                change: null,
                noChangeCaption: "Not counted in the average",
                hint: "Hires that have a score but are not assigned to a company yet. They are left out of the average until they are.",
                icon: <IconUserPlus01 />,
              }
            : {
                title: "As of",
                value: data.as_of ? formatDate(data.as_of) : "--",
                change: null,
                noChangeCaption: "The latest nightly scores in the period",
                icon: <IconCalendar />,
              },
        ]}
      />

      <Card className="rounded-xl">
        <CardContent className="flex flex-col gap-2">
          <span className="text-xs font-medium text-label-secondary">By band</span>
          {data.bands ? (
            <ScoreBandsBar bands={data.bands} />
          ) : (
            <p className="text-sm text-label-secondary">
              {notEnoughMessage(subject)}. Bands appear once at least 5 {subject} are scored (
              {data.n} so far).
            </p>
          )}
        </CardContent>
      </Card>

      <ByCompanyTable
        rows={mapByCompany(data.by_company, (entry) => entry.summary)}
        columns={byCompanyColumns(subject)}
        minWidth="min-w-[760px]"
      />
    </div>
  );
}
