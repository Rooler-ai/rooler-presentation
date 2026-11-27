"use client";

import type { ReactNode } from "react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconInfoCircle } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import {
  formatEstimatedCost,
  formatEstimatedLatency,
  RATES_REVIEWED,
  type EstimateSegment,
  type PipelineEstimate,
} from "../model/pipeline-estimates";
import { LEG_COLOR, LEG_LABEL } from "../model/pipeline-legs";

type Metric = "cost" | "latency";

const valueOf = (segment: EstimateSegment, metric: Metric): number | null =>
  metric === "cost" ? segment.costPerMin : segment.latencyMs;

const displayOf = (segment: EstimateSegment, metric: Metric): string => {
  const value = valueOf(segment, metric);
  if (value === null) return "not priced";
  return metric === "cost" ? `${formatEstimatedCost(value)}/min` : `${Math.round(value)}ms`;
};

function EstimateBar({ segments, metric }: { segments: EstimateSegment[]; metric: Metric }) {
  const priced = segments.filter((s) => (valueOf(s, metric) ?? 0) > 0);
  const total = priced.reduce((sum, s) => sum + (valueOf(s, metric) ?? 0), 0);

  if (total <= 0) {
    return <div className="h-3 w-full rounded-xl bg-surface-tertiary" aria-hidden />;
  }

  return (
    <div className="flex h-3 w-full items-stretch gap-0.5 overflow-hidden rounded-xl" aria-hidden>
      {priced.map((segment) => {
        const share = ((valueOf(segment, metric) ?? 0) / total) * 100;

        return (
          <Tooltip key={segment.leg}>
            <TooltipTrigger asChild>
              <div
                style={{ width: `${share}%` }}
                className={cn("h-full transition-[width] duration-300", LEG_COLOR[segment.leg].bar)}
              />
            </TooltipTrigger>
            <TooltipContent>
              <span className="font-medium">{LEG_LABEL[segment.leg]}</span> · {segment.label} ·{" "}
              {displayOf(segment, metric)}
              {segment.source ? (
                <span className="mt-0.5 block text-[11px] opacity-70">{segment.source}</span>
              ) : null}
            </TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}

/** 14px caption carrying the metric's hint. `HintedLabel` is fixed at 11px
 *  uppercase and has other consumers, so the affordance is rebuilt here. */
function HintedCaption({ hint, children }: { hint: string; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="w-fit cursor-help text-sm font-medium text-label-secondary underline decoration-dotted underline-offset-2">
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent>{hint}</TooltipContent>
    </Tooltip>
  );
}

function EstimateCard({
  label,
  value,
  unit,
  segments,
  metric,
  hint,
}: {
  label: string;
  value: string;
  unit: string;
  segments: EstimateSegment[];
  metric: Metric;
  hint: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-line bg-surface-card p-3">
      <div className="flex flex-col gap-1">
        <HintedCaption hint={hint}>{label}</HintedCaption>

        {/* One string, not a value plus a nested unit: JSX would swallow the
            newline between them and print "1,502ms". */}
        <span className="whitespace-nowrap text-lg font-semibold tabular-nums text-label">
          {`~${value}${unit}`}
        </span>
      </div>

      <EstimateBar segments={segments} metric={metric} />
    </div>
  );
}

/**
 * Sits at the top of the Assistant tab, mirroring the reference dashboard's
 * cost/latency headline — and, like it, showing **estimates from published
 * list prices**, not billed or measured figures (see `pipeline-estimates.ts`).
 * Updates live as you change the model/voice below.
 */
export function PipelineEstimateStrip({ estimate }: { estimate: PipelineEstimate }) {
  const { segments, totalCostPerMin, totalLatencyMs, isPartial, hasAny } = estimate;

  if (!hasAny) {
    return (
      <div className="flex items-center gap-2.5 rounded-2xl border border-line bg-surface-card p-3 text-sm text-label-secondary">
        <IconInfoCircle className="size-4 shrink-0 text-label-tertiary" aria-hidden />
        Pick a model and voice below to see an estimated cost and latency for this pipeline.
      </div>
    );
  }

  const unpriced = segments.filter((s) => s.costPerMin === null).map((s) => LEG_LABEL[s.leg]);

  return (
    <div className="flex flex-col gap-2">
      <div className="grid gap-2 sm:grid-cols-2">
        <EstimateCard
          label="Cost"
          value={formatEstimatedCost(totalCostPerMin)}
          unit="/min"
          segments={segments}
          metric="cost"
          hint={`Estimated from published list prices reviewed ${RATES_REVIEWED}, not from your billed calls. Hover a segment for the per-leg figure and its source.`}
        />
        <EstimateCard
          label="Latency"
          value={formatEstimatedLatency(totalLatencyMs)}
          unit=" ms"
          segments={segments}
          metric="latency"
          hint="Typical added response time per turn, summed across the transcriber, model and voice legs. Network and orchestration overhead are not included."
        />
      </div>

      {isPartial ? (
        <p className="px-1 text-xs text-label-tertiary">
          {unpriced.join(" and ")} {unpriced.length > 1 ? "aren't" : "isn't"} in the rate table, so
          both totals are a floor — the real figure is higher.
        </p>
      ) : null}
    </div>
  );
}
