"use client";

import {
  BasicDot,
  SAFETY_TONE_CLASSES,
  safetyBasicMeta,
  safetyCardClassName,
} from "@/entities/safety";
import type { SmsCategoryCard } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconAlertTriangle, IconArrowNarrowRight } from "@/shared/ui/icons";
import { formatMeasure, TREND_TEXT_CLASSES } from "../lib/outlook-cards";
import type { MergedBasic } from "../lib/overview-model";
import { categoryStatusChip, hasPercentile, percentileBar } from "../lib/record-display";
import { PercentileBar, RecordChipPill } from "./record-bits";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background";

/** The kit's short label when the key is a known BASIC ("HOS Compliance"), else the server's name. */
export const basicShortName = (card: MergedBasic): string => {
  const meta = safetyBasicMeta(card.key);
  return meta.name === "Not scored by SMS" ? card.name : meta.shortName;
};

/** The warnings a card's halves raise, as sentences (the detail panel spells them out). */
export const basicWarnings = (card: MergedBasic): string[] =>
  [
    card.outlook?.baseline.warning ? card.outlook.baseline.text : null,
    card.outlook?.unreliable
      ? "Unreliable: Rooler found no power-unit count for this measure."
      : null,
  ].filter((w): w is string => Boolean(w));

/**
 * One BASIC, two questions: where the carrier stands today (the record's
 * percentile against its threshold) and which way it is heading (the
 * outlook's measure over the next 12 months, one line). Everything else —
 * the sparkline, the figures, what moves it next — waits on the category's
 * own page, which the card opens.
 */
export function BasicCard({ card, onSelect }: { card: MergedBasic; onSelect?: () => void }) {
  const { record, outlook: trend } = card;
  const over = record?.status === "over_threshold";
  const chip = record ? categoryStatusChip(record.status) : null;
  const warnings = basicWarnings(card);
  const Tag = onSelect ? "button" : "div";

  return (
    <Tag
      type={onSelect ? "button" : undefined}
      onClick={onSelect}
      className={cn(
        safetyCardClassName,
        "group flex min-w-0 flex-col gap-3 px-4 py-3.5 text-left",
        onSelect && "cursor-pointer transition-colors hover:border-primary/60",
        onSelect && focusRing,
        over && SAFETY_TONE_CLASSES.danger.border,
      )}
    >
      <span className="flex items-start justify-between gap-2">
        <span
          className="flex min-w-0 items-center gap-2 text-sm/5 font-semibold text-label"
          title={card.name}
        >
          <BasicDot basic={card.key} />
          <span className="truncate">{basicShortName(card)}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          {warnings.length > 0 ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="flex size-[22px] items-center justify-center rounded-full bg-accent-orange/10 text-accent-orange">
                  <IconAlertTriangle aria-hidden className="size-3.5" />
                  <span className="sr-only">{warnings.join(" ")}</span>
                </span>
              </TooltipTrigger>
              <TooltipContent className="max-w-[280px]">{warnings.join(" ")}</TooltipContent>
            </Tooltip>
          ) : null}
          {chip ? <RecordChipPill chip={chip} /> : null}
        </span>
      </span>

      {record ? (
        hasPercentile(record) ? (
          <span className="flex flex-col gap-2">
            <span className="flex items-baseline gap-1.5">
              <span
                className={cn(
                  "text-[28px]/8 font-semibold tabular-nums",
                  over ? "text-accent-red" : "text-label",
                )}
              >
                {record.percentile}
              </span>
              <span className="text-[13px]/5 text-label-secondary">
                <span className="text-label-tertiary">/</span> {record.threshold}
              </span>
              {record.percentile_label ? <PercentileSourcePill card={record} /> : null}
            </span>
            <PercentileBar
              {...percentileBar(record.percentile, record.threshold)}
              over={over}
              label={`${card.name}: percentile ${record.percentile}, intervention threshold ${record.threshold}`}
            />
          </span>
        ) : (
          <span className="min-h-[52px] text-[13px]/5 text-label-secondary">
            {record.note ?? "No percentile."}
          </span>
        )
      ) : trend ? (
        <span className="flex items-baseline gap-1.5">
          <span className="text-[28px]/8 font-semibold text-label tabular-nums">
            {formatMeasure(trend.now)}
          </span>
          <span className="text-[13px]/5 text-label-secondary">measure today</span>
        </span>
      ) : null}

      <span className="flex items-center justify-between gap-2">
        <TrendLine card={card} />
        {onSelect ? (
          <span className="flex shrink-0 items-center gap-0.5 text-xs/4 font-medium text-primary opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
            Open
            <IconArrowNarrowRight aria-hidden className="size-3.5" />
          </span>
        ) : null}
      </span>
    </Tag>
  );
}

/** "Falling 0.44 → 0.34 by Oct 2027" / "Rising …" / "Flat through …" / "No change expected". */
function TrendLine({ card }: { card: MergedBasic }) {
  const trend = card.outlook;
  if (!trend) {
    return <span className="text-[13px]/5 text-label-tertiary">No outlook for this category.</span>;
  }
  if (trend.trend === "zero") {
    return <span className="text-[13px]/5 text-label-secondary">No change expected.</span>;
  }
  const word = trend.trend === "better" ? "Falling" : trend.trend === "worse" ? "Rising" : "Flat";
  return (
    <span className="flex items-center gap-1.5 text-[13px]/5 text-label-secondary">
      <span className={cn("font-medium", TREND_TEXT_CLASSES[trend.trend])}>{word}</span>
      <span className="font-mono text-label tabular-nums">{formatMeasure(trend.now)}</span>
      <IconArrowNarrowRight aria-hidden className="size-3.5 text-label-tertiary" />
      <span className={cn("font-mono tabular-nums", TREND_TEXT_CLASSES[trend.trend])}>
        {formatMeasure(trend.end)}
      </span>
      <span>by {trend.endLabel}</span>
    </span>
  );
}

/** "Estimated" / "From your FMCSA login · Sep 2026", with the server's tooltip. */
function PercentileSourcePill({ card }: { card: SmsCategoryCard }) {
  const pill = (
    <span className="inline-flex h-5 items-center rounded-full bg-surface-tertiary px-2 text-[11px]/4 font-medium text-label">
      {card.percentile_label}
    </span>
  );
  if (!card.percentile_tooltip) return pill;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{pill}</TooltipTrigger>
      <TooltipContent className="max-w-[260px]">{card.percentile_tooltip}</TooltipContent>
    </Tooltip>
  );
}
