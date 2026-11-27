"use client";

import type {
  CarrierMcs150SignalsResponse,
  CarrierRiskFactorsResponse,
  IssEstimate,
  Mcs150Signal,
  RiskFactor,
} from "@/shared/api/generated/models";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconInfoCircle } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import { useCarrierMcs150SignalsQuery, useCarrierRiskFactorsQuery } from "../../hooks";
import { DASH, formatDate } from "../../lib";
import type { CarrierSectionProps } from "../../model";
import { BackendNote, FmcsaQueryState, RoolerEstimateLabel } from "../common";
import {
  groupRiskFactors,
  humanizeKey,
  OVERALL_SIGNAL_LABEL,
  RISK_STATUS_TONE,
  riskGradeHeading,
  SIGNAL_STATUS_LABEL,
  signalStatusTone,
  type Tone,
} from "./overview-format";
import { OverviewCard, Pill, ToneIcon, TONE_TEXT } from "./overview-ui";

/** Must stay assignable from {@link CarrierSectionProps} — the section registry renders it. */
export type RiskSectionProps = CarrierSectionProps;

/**
 * Risk factors (pics/safety/risk_factors.png): §15 Rooler's roll-up — grade
 * with its explanation, overrides, rows grouped by category, the ISS-style
 * estimate (labelled as ours), `note` — and §17 MCS-150 signals (signals, not
 * findings). Both are Rooler's reading of public FMCSA data, never FMCSA's.
 */
export function RiskSection({ dotNumber }: RiskSectionProps) {
  const risk = useCarrierRiskFactorsQuery(dotNumber);
  const signals = useCarrierMcs150SignalsQuery(dotNumber);

  return (
    <div className="flex flex-col gap-3">
      <FmcsaQueryState query={risk}>{(data) => <RiskFactors data={data} />}</FmcsaQueryState>
      <OverviewCard title="MCS-150 signals">
        <FmcsaQueryState query={signals} compactError>
          {(data) => <Mcs150Signals data={data} />}
        </FmcsaQueryState>
      </OverviewCard>
    </div>
  );
}

const GRADE_BORDER: Record<Tone, string> = {
  positive: "border-l-accent-green",
  caution: "border-l-accent-orange",
  negative: "border-l-accent-red",
  neutral: "border-l-line",
};

// ── §15 risk factors ─────────────────────────────────────────────────

function RiskFactors({ data }: { data: CarrierRiskFactorsResponse }) {
  const { summary } = data;
  const grade = riskGradeHeading(summary.grade);
  const groups = groupRiskFactors(data.factors);
  const overrides = summary.overrides ?? [];

  return (
    <div className="flex flex-col gap-3">
      <section className="overflow-hidden rounded-xl border border-line bg-surface">
        <div
          className={cn(
            "flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-l-4 border-b-line px-5 py-3",
            GRADE_BORDER[grade.tone],
          )}
        >
          <span className={cn("text-base font-semibold", TONE_TEXT[grade.tone])}>
            {grade.label}
          </span>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className="inline-flex items-center gap-1 text-xs text-label-tertiary"
                aria-label="How the grade is calculated"
              >
                <IconInfoCircle className="size-3.5" aria-hidden />
                Rooler grade
                {summary.score !== null && summary.score !== undefined
                  ? ` · score ${summary.score}`
                  : ""}
              </button>
            </TooltipTrigger>
            <TooltipContent className="max-w-sm">{summary.grade_explanation}</TooltipContent>
          </Tooltip>
          <span className="text-sm text-label-secondary">{summary.headline}</span>
        </div>

        {overrides.length > 0 ? (
          <div className="flex flex-col gap-1 border-b border-line px-5 py-3">
            <span className="text-xs font-medium text-label-secondary">Forced to High by:</span>
            <ul className="flex flex-col gap-1">
              {overrides.map((override) => (
                <li key={override} className="flex items-start gap-2 text-sm text-label">
                  <ToneIcon tone="negative" className="mt-0.5" />
                  {override}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="flex flex-col divide-y divide-line px-5">
          {groups.length === 0 ? (
            <p className="py-4 text-sm text-label-secondary">No risk factors could be judged.</p>
          ) : (
            groups.map((group) => (
              <div key={group.key} className="flex flex-col gap-3 py-4">
                <h3 className="text-xs font-semibold tracking-wide text-label-secondary uppercase">
                  {group.label}
                </h3>
                {group.factors.map((factor) => (
                  <RiskFactorRow key={factor.id} factor={factor} />
                ))}
              </div>
            ))
          )}
        </div>
      </section>

      <IssEstimateCard estimate={data.iss_estimate} />
      <BackendNote note={data.note} />
    </div>
  );
}

function RiskFactorRow({ factor }: { factor: RiskFactor }) {
  const unavailable = factor.available === false;
  const tone = unavailable ? "neutral" : (RISK_STATUS_TONE[factor.status] ?? "neutral");
  const meta = [factor.window, factor.threshold].filter(Boolean).join(" · ");
  return (
    <div className="flex items-start gap-3">
      <ToneIcon tone={tone} className="mt-0.5" />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm font-medium text-label">
          {factor.label}
          {factor.display && !unavailable ? (
            <span className="font-normal text-label-secondary"> · {factor.display}</span>
          ) : null}
        </span>
        <span className="text-xs text-label-secondary">
          {unavailable ? `Not available — ${factor.detail}` : factor.detail}
        </span>
        {meta ? <span className="text-xs text-label-tertiary">{meta}</span> : null}
      </div>
    </div>
  );
}

const ISS_RECOMMENDATION: Record<string, { label: string; tone: Tone }> = {
  inspect: { label: "Inspect", tone: "negative" },
  optional: { label: "Optional", tone: "caution" },
  pass: { label: "Pass", tone: "positive" },
};

function IssEstimateCard({ estimate }: { estimate: IssEstimate }) {
  const recommendation = estimate.recommendation
    ? ISS_RECOMMENDATION[estimate.recommendation]
    : null;
  const scored = estimate.group === "safety_data";
  const range = estimate.score_range;
  const above = estimate.basics_above_threshold ?? [];
  const gaps = estimate.gaps ?? [];

  return (
    <OverviewCard title="Inspection selection (ISS-style)" trailing={<RoolerEstimateLabel />}>
      <div className="flex flex-col gap-2">
        {estimate.label ? <p className="text-xs text-label-tertiary">{estimate.label}</p> : null}
        {scored ? (
          <div className="flex flex-wrap items-center gap-2">
            {recommendation ? <Pill tone={recommendation.tone}>{recommendation.label}</Pill> : null}
            {estimate.alert ? <Pill tone="negative">ISS alert</Pill> : null}
            {estimate.score !== null && estimate.score !== undefined ? (
              <span className="text-sm font-semibold text-label">
                Score {estimate.score}
                {range && range.length === 2 ? (
                  <span className="font-normal text-label-tertiary">
                    {" "}
                    (band {range[0]}–{range[1]})
                  </span>
                ) : null}
              </span>
            ) : null}
          </div>
        ) : null}
        {above.length > 0 ? (
          <p className="text-sm text-label">
            <span className="text-label-secondary">At or above threshold:</span> {above.join(", ")}
          </p>
        ) : null}
        <p className="text-sm text-label-secondary">{estimate.explanation}</p>
        {gaps.length > 0 ? (
          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-label-secondary">What it can&apos;t see</span>
            <ul className="list-disc pl-4 text-xs text-label-tertiary">
              {gaps.map((gap) => (
                <li key={gap}>{gap}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </OverviewCard>
  );
}

// ── §17 MCS-150 signals ──────────────────────────────────────────────

function Mcs150Signals({ data }: { data: CarrierMcs150SignalsResponse }) {
  const overall = OVERALL_SIGNAL_LABEL[data.overall] ?? { label: data.overall, tone: "neutral" };
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Pill tone={overall.tone}>{overall.label}</Pill>
        {data.label ? <span className="text-sm font-medium text-label">{data.label}</span> : null}
        <span className="text-xs text-label-tertiary">
          {data.has_history && data.history_since
            ? `History recorded since ${formatDate(data.history_since)}`
            : data.archive_enabled
              ? "Building history — most signals need about 6 months"
              : "History archive isn't running on this environment"}
        </span>
      </div>
      {data.detail ? <p className="text-sm text-label-secondary">{data.detail}</p> : null}
      <div className="flex flex-col gap-3">
        {data.signals.map((signal) => (
          <SignalRow key={signal.type} signal={signal} />
        ))}
      </div>
      <BackendNote note={data.note} />
    </div>
  );
}

function SignalRow({ signal }: { signal: Mcs150Signal }) {
  const tone = signalStatusTone(signal.status, signal.severity);
  const evidence = signal.evidence ?? [];
  const values = Object.entries(signal.values ?? {});
  return (
    <div className="flex items-start gap-3">
      <ToneIcon tone={tone} className="mt-0.5" />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-2 text-sm font-medium text-label">
          {signal.label}
          <Pill tone={tone}>{SIGNAL_STATUS_LABEL[signal.status] ?? signal.status}</Pill>
        </span>
        <span className="text-xs text-label-secondary">{signal.detail}</span>
        {evidence.length > 0 ? (
          <ul className="list-disc pl-4 text-xs text-label-tertiary">
            {evidence.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        ) : null}
        {values.length > 0 ? (
          <span className="text-xs text-label-tertiary">
            {values
              .map(
                ([key, value]) =>
                  `${humanizeKey(key)}: ${value === null ? DASH : value.toLocaleString("en-US")}`,
              )
              .join(" · ")}
          </span>
        ) : null}
      </div>
    </div>
  );
}
