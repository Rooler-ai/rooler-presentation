"use client";

import { HintedLabel, SegmentedControl } from "@/shared/ui";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";

import { useScoreForecastQuery } from "../../hooks/use-scores-analytics";
import { analyticsReportErrorMessage } from "../../lib/report-error";
import {
  forecastDirectionLabel,
  forecastDisplay,
  formatScore,
  SCORE_METRIC_SUBJECT,
} from "../../lib/scores";
import type { ScoreHorizon, ScoreMetric } from "../../model/scores";

const HORIZON_OPTIONS = [
  { value: "30", label: "30 days" },
  { value: "60", label: "60 days" },
  { value: "90", label: "90 days" },
] as const;

function RangeLine({
  low,
  high,
  caption,
}: {
  low: number | null;
  high: number | null;
  caption: string;
}) {
  if (low == null || high == null) return null;
  return (
    <p className="text-sm text-label-secondary">
      {caption}: <span className="font-medium text-label tabular-nums">{formatScore(low)}</span> to{" "}
      <span className="font-medium text-label tabular-nums">{formatScore(high)}</span>
    </p>
  );
}

/**
 * Where the average score is heading, from today. What it shows follows the
 * forecast's `status`: under 3 weeks of history only "if nothing new
 * happens", 3 to 7 weeks an early estimate with a wide range, 8 weeks and up
 * the estimate with its 80% range, and no forecast when hiring has too few
 * months of hires.
 */
export function ScoreForecastCard({
  metric,
  horizon,
  onHorizonChange,
}: {
  metric: ScoreMetric;
  horizon: ScoreHorizon;
  onHorizonChange: (horizon: ScoreHorizon) => void;
}) {
  const { data, isPending, isError, error, refetch } = useScoreForecastQuery(metric, horizon);
  const display = data ? forecastDisplay(data, SCORE_METRIC_SUBJECT[metric]) : null;
  const direction =
    data && display?.kind !== "none" ? forecastDirectionLabel(data.direction) : null;

  return (
    <Card className="h-full rounded-xl">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <CardTitle>Forecast</CardTitle>
          <HintedLabel hint="Worked out from the scores recorded so far. It firms up as more weeks of history come in.">
            Average score in {horizon} days
          </HintedLabel>
        </div>
        <SegmentedControl
          size="xs"
          ariaLabel="Forecast how far ahead"
          value={String(horizon) as (typeof HORIZON_OPTIONS)[number]["value"]}
          onValueChange={(value) => onHorizonChange(Number(value) as ScoreHorizon)}
          options={HORIZON_OPTIONS}
        />
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {isPending ? (
          <Skeleton className="h-[96px] w-full" />
        ) : isError ? (
          <CompactErrorFallback
            message={analyticsReportErrorMessage(error)}
            onRetry={() => void refetch()}
            className="items-start [&>span]:overflow-visible [&>span]:whitespace-normal"
          />
        ) : !display || display.kind === "none" ? (
          <p className="text-sm text-label-secondary">{display?.message ?? "No forecast yet."}</p>
        ) : (
          <>
            {display.kind === "rolloff" ? (
              <span className="text-xs font-medium text-label-secondary">
                If nothing new happens
              </span>
            ) : null}
            {display.kind === "limited" ? (
              <span className="w-fit rounded-full bg-surface-secondary px-2 py-0.5 text-xs font-medium text-label-secondary">
                Early estimate
              </span>
            ) : null}
            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-semibold text-label tabular-nums">
                {formatScore(display.value)}
              </span>
              {direction ? <span className="text-sm text-label-secondary">{direction}</span> : null}
            </div>
            {display.kind === "rolloff" ? (
              <p className="text-sm text-label-secondary">
                Based only on old events dropping out of the score. There is not enough history yet
                for a trend.
              </p>
            ) : null}
            {display.kind === "limited" ? (
              <>
                <RangeLine low={display.low} high={display.high} caption="Likely between" />
                <p className="text-sm text-label-secondary">
                  Only a few weeks of history so far, so the range is wide.
                </p>
              </>
            ) : null}
            {display.kind === "full" ? (
              <RangeLine
                low={display.low}
                high={display.high}
                caption="80% chance it lands between"
              />
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  );
}
