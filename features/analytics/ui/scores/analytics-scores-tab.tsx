"use client";

import { useState } from "react";

import { useUrlParam } from "@/shared/hooks";
import { httpStatusOf } from "@/shared/lib";
import { SegmentedControl } from "@/shared/ui";
import { Card, CardContent } from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { ReportingBoundary } from "@/shared/ui/error-boundary";

import { useScoreMetricAccess, useScoreSummaryQuery } from "../../hooks/use-scores-analytics";
import {
  canReadScoreMovers,
  resolveScoreMetric,
  SCORE_METRIC_CAPTIONS,
  SCORE_METRIC_LABELS,
} from "../../lib/scores";
import type { ScoreHorizon, ScoreMetric } from "../../model/scores";
import type { AnalyticsPeriod } from "../../model/types";
import { ReportGroup } from "../report-group";
import { ScoreForecastCard } from "./score-forecast-card";
import { ScoreMoversCard } from "./score-movers-card";
import { ScoreNarrativePanel } from "./score-narrative-panel";
import { ScoreSummarySection } from "./score-summary-section";
import { ScoreTrendChart } from "./score-trend-chart.lazy";

/** The chosen metric lives in the URL beside `?tab=`, so a link opens the same score. */
export const SCORE_METRIC_PARAM = "metric";

function PlainCard({ title, text }: { title: string; text: string }) {
  return (
    <Card className="rounded-xl">
      <CardContent className="flex flex-col gap-1">
        <span className="text-sm font-medium text-label">{title}</span>
        <p className="text-sm text-label-secondary">{text}</p>
      </CardContent>
    </Card>
  );
}

/**
 * Analytics › Scores: the five operating scores (safety, behavioral, truck
 * health, unit in beta, hiring) over the selected companies. The picker
 * offers only the scores this user may read — Unit also needs the
 * `unit-score` feature on in every selected company.
 */
export function AnalyticsScoresTab({ period }: { period: AnalyticsPeriod }) {
  const access = useScoreMetricAccess();
  const [metricParam, setMetricParam] = useUrlParam(SCORE_METRIC_PARAM, { method: "replace" });
  const metric = resolveScoreMetric(metricParam, access.metrics);

  if (access.isLoading) return <Skeleton className="h-9 w-[420px] max-w-full" />;
  if (!metric) {
    return (
      <PlainCard
        title="No scores to show"
        text="You don't have access to any of the scores. Ask an owner or admin for access."
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <SegmentedControl
          ariaLabel="Score"
          className="w-fit max-w-full overflow-x-auto"
          value={metric}
          onValueChange={(next) => setMetricParam(next)}
          options={access.metrics.map((value) => ({ value, label: SCORE_METRIC_LABELS[value] }))}
        />
        <p className="text-xs text-label-tertiary">{SCORE_METRIC_CAPTIONS[metric]}</p>
      </div>

      {/* Keyed by the metric: grain, horizon and the narrative's "seen" start over per score. */}
      <ScoreMetricBody
        key={metric}
        metric={metric}
        period={period}
        canReadMovers={canReadScoreMovers(access.granted, metric)}
      />
    </div>
  );
}

function ScoreMetricBody({
  metric,
  period,
  canReadMovers,
}: {
  metric: ScoreMetric;
  period: AnalyticsPeriod;
  canReadMovers: boolean;
}) {
  const [horizon, setHorizon] = useState<ScoreHorizon>(90);
  // The same query the summary renders (deduplicated): the unit routes answer
  // 404 when the beta is off in any selected company.
  const summary = useScoreSummaryQuery(metric, period);
  if (metric === "unit" && httpStatusOf(summary.error) === 404) {
    return (
      <PlainCard
        title="Not available for this selection"
        text="The unit score is in beta and has to be turned on for every selected company. Pick only companies that have it to see it here."
      />
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <ReportGroup
        title="Where it stands"
        caption="The latest nightly scores in the selected period, and the change against 30 days earlier."
      >
        <ReportingBoundary
          name="score-narrative"
          tags={{ widget: "analytics-scores" }}
          fallback={null}
        >
          <ScoreNarrativePanel metric={metric} horizon={horizon} />
        </ReportingBoundary>
        <ReportingBoundary
          name="score-summary"
          tags={{ widget: "analytics-scores" }}
          variant="compact"
        >
          <ScoreSummarySection metric={metric} period={period} />
        </ReportingBoundary>
      </ReportGroup>

      <ReportGroup
        title="Over time"
        caption="The trend covers at least the last 180 days of the period. The forecast always starts from today."
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <ScoreTrendChart metric={metric} period={period} />
          </div>
          <ReportingBoundary
            name="score-forecast"
            tags={{ widget: "analytics-scores" }}
            variant="compact"
          >
            <ScoreForecastCard metric={metric} horizon={horizon} onHorizonChange={setHorizon} />
          </ReportingBoundary>
        </div>
      </ReportGroup>

      {canReadMovers ? (
        <ReportGroup title="Who moved" caption="The biggest changes over the last 30 days.">
          <ReportingBoundary
            name="score-movers"
            tags={{ widget: "analytics-scores" }}
            variant="compact"
          >
            <ScoreMoversCard metric={metric} />
          </ReportingBoundary>
        </ReportGroup>
      ) : null}
    </div>
  );
}
