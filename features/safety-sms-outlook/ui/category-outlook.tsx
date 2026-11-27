"use client";

import { SAFETY_TONE_CLASSES, safetyBasicMeta } from "@/entities/safety";
import type { SmsOutlook } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { IconAlertTriangle } from "@/shared/ui/icons";
import {
  formatMeasure,
  sparklineLabel,
  TREND_TEXT_CLASSES,
  type OutlookCardData,
} from "../lib/outlook-cards";
import { columnLabel } from "../lib/outlook-dates";
import type { MergedBasic } from "../lib/overview-model";
import { inspectionsWithViolationLabel, measureDeltaLabel } from "../lib/record-display";
import { basicWarnings } from "./basic-card";

/** The sparkline's tallest bar. */
const BAR_MAX_PX = 56;

/**
 * The pressed category's measure story, over its violations: the measure now
 * and at the end of the outlook with the 13-month sparkline (month labels
 * under it), the record's own figures, where FMCSA's published number
 * differs, what moves it next, and every warning the outlook raises for it.
 */
export function CategoryOutlook({
  card,
  outlook,
  inspections,
}: {
  card: MergedBasic;
  outlook: SmsOutlook | undefined;
  /** `overview.inspections.inspections` — the "of N" of the figures. */
  inspections: number | null;
}) {
  const { record, outlook: trend } = card;
  const delta = record ? measureDeltaLabel(record.measure_delta, record.measure_delta_since) : null;
  const figures = [
    record ? inspectionsWithViolationLabel(record.inspections_with_violation, inspections) : null,
    trend?.fmcsaShows ?? null,
  ].filter((f): f is string => Boolean(f));
  const warnings = basicWarnings(card);

  if (!trend || !outlook) {
    return record && (figures.length > 0 || delta) ? (
      <p className="flex flex-wrap items-center gap-x-3 text-[13px]/5 text-label-secondary">
        <span>
          Measure{" "}
          <b className="font-mono font-medium text-label tabular-nums">
            {formatMeasure(record.measure)}
          </b>
        </span>
        {delta ? (
          <span className={cn("font-mono", SAFETY_TONE_CLASSES[delta.tone].text)}>
            {delta.text}
          </span>
        ) : null}
        {figures.map((f) => (
          <span key={f}>{f}</span>
        ))}
      </p>
    ) : null;
  }

  const trendClass = TREND_TEXT_CLASSES[trend.trend];
  return (
    <div className="grid gap-x-8 gap-y-4 rounded-xl border border-line px-4 py-3.5 lg:grid-cols-[minmax(0,520px)_minmax(0,1fr)]">
      <div className="flex flex-col gap-2">
        <span className="text-[13px]/5 font-medium text-label">
          Measure over the next {outlook.months} months
        </span>
        <span className="flex items-end gap-3">
          <span className="flex flex-col">
            <span className="text-xs/4 text-label-secondary">Now</span>
            <span className="text-[22px]/7 font-semibold text-label tabular-nums">
              {formatMeasure(trend.now)}
            </span>
          </span>
          <span aria-hidden className="pb-1 text-label-tertiary">
            →
          </span>
          <span className="flex flex-col">
            <span className="text-xs/4 text-label-secondary">{trend.endLabel}</span>
            <span className={cn("text-[22px]/7 font-semibold tabular-nums", trendClass)}>
              {formatMeasure(trend.end)}
            </span>
          </span>
          <span className={cn("pb-1 font-mono text-[13px]", trendClass)}>{trend.delta}</span>
          {delta ? (
            <span
              className={cn("pb-1 font-mono text-[13px]", SAFETY_TONE_CLASSES[delta.tone].text)}
              title="The change FMCSA's last snapshot brought"
            >
              {delta.text}
            </span>
          ) : null}
        </span>
        <Sparkline outlook={outlook} card={trend} basic={card.key} />
      </div>
      <div className="flex flex-col gap-1.5 text-[13px]/5">
        {figures.length > 0 ? <p className="text-label-secondary">{figures.join(" · ")}</p> : null}
        <p className="text-label">{trend.nextLine}</p>
        <p className="text-label-secondary">
          {trend.baseline.warning ? null : trend.baseline.text}
        </p>
        {warnings.map((warning) => (
          <p key={warning} className="flex items-start gap-1.5 text-accent-orange">
            <IconAlertTriangle aria-hidden className="mt-0.5 size-3.5 shrink-0" />
            <span>{warning}</span>
          </p>
        ))}
      </div>
    </div>
  );
}

/** 13 bars, "Now" grey, then the scenario's months in the BASIC's colour, the months named under them. */
function Sparkline({
  outlook,
  card,
  basic,
}: {
  outlook: SmsOutlook;
  card: OutlookCardData;
  basic: string;
}) {
  const fill = safetyBasicMeta(basic).dotClass;
  return (
    <div className="flex flex-col gap-1">
      <span
        role="img"
        aria-label={sparklineLabel(outlook, card)}
        className="flex h-[60px] items-end gap-[3px] border-b border-line"
      >
        {card.values.map((value, i) => {
          const height =
            card.scaleMax > 0 && value ? Math.max(2, (value / card.scaleMax) * BAR_MAX_PX) : 2;
          return (
            <span
              key={outlook.snapshots[i]?.date ?? i}
              title={`${columnLabel(outlook.snapshots[i]?.date, i)}: ${formatMeasure(value)}`}
              className={cn(
                "block min-w-0 flex-1 rounded-t-[2px]",
                i === 0 || card.trend === "zero" ? "bg-label-quaternary" : fill,
              )}
              style={{ height }}
            />
          );
        })}
      </span>
      <span aria-hidden className="flex gap-[3px] text-[10px]/3 text-label-tertiary">
        {outlook.snapshots.map((s, i) => (
          <span key={s.date} className="min-w-0 flex-1 truncate text-center">
            {i === 0 || i % 3 === 0 ? columnLabel(s.date, i) : ""}
          </span>
        ))}
      </span>
    </div>
  );
}
