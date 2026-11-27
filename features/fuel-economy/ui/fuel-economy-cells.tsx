"use client";

import type { MouseEvent, ReactNode } from "react";

import { MAP_STATUS_CONFIG } from "@/shared/config/map-status";
import type { MapStatus, TruckMpgLastFill } from "@/shared/api/generated/models";
import { formatRelativeDayTime } from "@/shared/lib/format-relative-day-time";
import { cn } from "@/shared/lib/cn";
import { HoverPrefetchLink, OutlineStatusBadge, TruncatedText } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";

import {
  RANGE_BASIS_LABEL,
  fillAmount,
  fillPlace,
  formatGapPct,
  formatLevel,
  formatRange,
  formatWhole,
  isShortRange,
  isStaleReading,
  formatMpg,
  isLowMpg,
  isOverGap,
  lowMpgReason,
  mpgSourceLabel,
  unaccountedLabel,
  MPG_GAP_THRESHOLD_PCT,
} from "../model/fuel-economy";

/** The app's empty cell. */
export const emptyCell = <span className="text-sm text-label-tertiary">—</span>;

/** A two-line cell: 14px over 12px secondary. */
export function TwoLines({ main, sub }: { main: ReactNode; sub?: ReactNode }) {
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className="min-w-0 truncate text-sm/5 font-medium text-label">{main}</span>
      {sub ? <TruncatedText className="text-xs/4 text-label-secondary">{sub}</TruncatedText> : null}
    </span>
  );
}

/** The grid's loading row in the same two-line shape. */
export const twoLineSkeleton = () => (
  <span className="flex flex-col gap-1.5">
    <Skeleton className="h-3.5 w-24" />
    <Skeleton className="h-3 w-16" />
  </span>
);

const linkClass =
  "w-fit max-w-full truncate text-sm/5 font-medium text-label hover:text-primary hover:underline [text-underline-position:from-font]";

/** A row click is not a thing here, but a link still must not bubble into the grid's own handlers. */
const stop = (event: MouseEvent) => event.stopPropagation();

/** A name or number that opens its page; prefetched on hover, not on sight. */
export function LinkedValue({ href, children }: { href: string; children: ReactNode }) {
  return (
    <HoverPrefetchLink href={href} onClick={stop} className={linkClass}>
      {children}
    </HoverPrefetchLink>
  );
}

/** The fleet map's badge, in the map's own words and colours. */
export function StatusCell({ status }: { status: MapStatus }) {
  const config = MAP_STATUS_CONFIG[status];
  if (!config) return emptyCell;
  return <OutlineStatusBadge label={config.label} className={config.textClass} />;
}

/**
 * The truck's MPG for the period — the figure the row is about. Red when it
 * falls short of the company's norm (or under the fixed line without one);
 * under it, where the figure comes from.
 */
export function MpgCell({
  mpg,
  source,
  norm,
}: {
  mpg: number | null | undefined;
  source?: string | null;
  /** The truck's company MPG norm (`norm_mpg`). */
  norm?: number | null;
}) {
  const value = formatMpg(mpg);
  if (!value) {
    return <TwoLines main={<span className="text-label-tertiary">—</span>} sub="No data" />;
  }
  const low = isLowMpg(mpg, norm);
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span
        className={cn(
          "text-base/5 font-semibold tabular-nums",
          low ? "text-accent-red" : "text-label",
        )}
        title={low ? lowMpgReason(norm) : undefined}
      >
        {value}
      </span>
      <span className="truncate text-xs/4 text-label-secondary">
        {mpgSourceLabel(source) ?? "—"}
      </span>
    </span>
  );
}

/**
 * How far the fuel-card MPG sits under the ELD's, and the fuel that stands
 * for. Red from the threshold up — fuel was bought that this truck did not
 * burn. Empty unless the truck has both figures.
 */
export function GapCell({
  gapPct,
  unaccountedGallons,
}: {
  gapPct: number | null | undefined;
  unaccountedGallons: number | null | undefined;
}) {
  const value = formatGapPct(gapPct);
  if (!value) return emptyCell;
  const over = isOverGap(gapPct);
  return (
    <TwoLines
      main={
        <span
          className={cn("tabular-nums", over && "text-accent-red")}
          title={
            over ? `The fuel cards sit ${MPG_GAP_THRESHOLD_PCT}% or more under the ELD` : undefined
          }
        >
          {value}
        </span>
      }
      sub={unaccountedLabel(unaccountedGallons)}
    />
  );
}

/**
 * A tank level (fuel or DEF): the percent, red at or under its line, and under
 * it the gallons (fuel, when the tank size is known) or — for a reading that is
 * no longer fresh — when it was taken.
 */
export function LevelCell({
  pct,
  low,
  gallons,
  measuredAt,
}: {
  pct: number | null | undefined;
  low: boolean;
  gallons?: number | null;
  measuredAt?: string | null;
}) {
  const value = formatLevel(pct);
  if (!value) return emptyCell;
  const stale = isStaleReading(measuredAt);
  const sub = stale
    ? `as of ${formatRelativeDayTime(measuredAt!)}`
    : typeof gallons === "number"
      ? `${formatWhole(gallons)} gal`
      : undefined;
  return (
    <TwoLines
      main={<span className={cn("tabular-nums", low && "text-accent-red")}>{value}</span>}
      sub={sub}
    />
  );
}

/**
 * How far the truck gets on what is in the tank. An estimate ("~"), red when
 * short. A truck with a level but no tank size says so — that is what stops
 * the range from being worked out, and it is fixed on the truck's page.
 */
export function RangeCell({
  miles,
  basis,
  hasLevel,
}: {
  miles: number | null | undefined;
  basis: string | null | undefined;
  hasLevel: boolean;
}) {
  const value = formatRange(miles);
  if (!value) {
    return hasLevel ? (
      <span className="text-sm/5 text-label-tertiary">Tank size not set</span>
    ) : (
      emptyCell
    );
  }
  return (
    <TwoLines
      main={
        <span className={cn("tabular-nums", isShortRange(miles) && "text-accent-red")}>
          {value}
        </span>
      }
      sub={basis ? RANGE_BASIS_LABEL[basis] : undefined}
    />
  );
}

/** The truck's latest diesel fill: when and how much, over where. */
export function LastFillCell({ fill }: { fill: TruckMpgLastFill | null | undefined }) {
  if (!fill) return emptyCell;
  const main = [fill.at ? formatRelativeDayTime(fill.at) : null, fillAmount(fill)]
    .filter(Boolean)
    .join(", ");
  return <TwoLines main={main || "Fill"} sub={fillPlace(fill)} />;
}
