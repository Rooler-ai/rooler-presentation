import type {
  BasicInfo,
  BasicMeasures,
  DisputeDefault,
  OutlookSnapshot,
  SmsOutlook,
} from "@/shared/api/generated/models";

import { columnLabel, dayLabel, shortMonth, shortMonthYear } from "./outlook-dates";
import { eventSentence, nextEventFor } from "./outlook-events";
import { isBaselineScenario } from "./outlook-params";

export type MeasureTrend = "better" | "worse" | "same" | "zero";

export const TREND_TEXT_CLASSES: Record<MeasureTrend, string> = {
  better: "text-accent-green",
  worse: "text-accent-red",
  same: "text-label",
  zero: "text-label-secondary",
};

/** A measure as sent (2 decimals); null → "—". */
export const formatMeasure = (value: number | null | undefined): string =>
  value === null || value === undefined ? "—" : value.toFixed(2);

const measureOf = (snapshot: OutlookSnapshot | undefined, key: string): number | null => {
  const value = snapshot?.measures[key as keyof BasicMeasures];
  return typeof value === "number" ? value : null;
};

/** "+0.42" / "−0.42" (a true minus) / "0.00" — display arithmetic on two server values. */
export function formatDelta(from: number | null, to: number | null): string {
  if (from === null || to === null) return "—";
  const d = Math.round((to - from) * 100) / 100;
  if (d > 0) return `+${d.toFixed(2)}`;
  if (d < 0) return `−${Math.abs(d).toFixed(2)}`;
  return "0.00";
}

/** Better = lower. */
export function compareMeasures(from: number | null, to: number | null): MeasureTrend {
  if (from === null || to === null) return "same";
  const d = Math.round((to - from) * 100) / 100;
  if (d < 0) return "better";
  if (d > 0) return "worse";
  return "same";
}

const isZero = (values: readonly (number | null)[]) => values.every((v) => v === null || v === 0);

export interface OutlookCardData {
  key: string;
  name: string;
  threshold: number;
  now: number | null;
  end: number | null;
  endLabel: string;
  trend: MeasureTrend;
  delta: string;
  /** Scenario values, "Now" first. */
  values: (number | null)[];
  /** The sparkline's scale: the max of scenario and baseline. */
  scaleMax: number;
  nextLine: string;
  baseline: { text: string; warning: boolean };
  /** "FMCSA shows 1.20" when FMCSA's published number differs from Now. */
  fmcsaShows: string | null;
  /** UD / CI with no power-unit source at all. */
  unreliable: boolean;
}

/** UD and CI divide by power units; clean inspections don't move them. */
const dividesByPowerUnits = (basic: BasicInfo) =>
  basic.denominator === "power_units" || basic.key === "UD" || basic.key === "CI";

/** One BASIC card, all from the response (the frontend computes no measure). */
export function outlookCard(outlook: SmsOutlook, basic: BasicInfo): OutlookCardData {
  const { key } = basic;
  const values = outlook.snapshots.map((s) => measureOf(s, key));
  const baselineValues = outlook.baseline.map((s) => measureOf(s, key));
  const now = values[0] ?? null;
  const end = values.at(-1) ?? null;
  const baselineEnd = baselineValues.at(-1) ?? null;
  const zero = isZero(values) && isZero(baselineValues);
  const trend = zero ? "zero" : compareMeasures(now, end);

  const next = nextEventFor(outlook.events, key);
  const nextText = next ? eventSentence(next, outlook.today)?.text : null;
  const nextLine = zero
    ? "No change expected."
    : nextText
      ? `Next: ${nextText}`
      : `No change in the next ${outlook.months} months.`;

  let baseline: OutlookCardData["baseline"];
  if (zero) {
    baseline = {
      text: "No violations in 24 months; it stays 0 unless one is added.",
      warning: false,
    };
  } else if (dividesByPowerUnits(basic)) {
    baseline = {
      text: "Clean inspections don’t move this one; aging, disputes and power units do.",
      warning: false,
    };
  } else if (isBaselineScenario(outlook.assumptions, outlook.defaults)) {
    baseline = { text: "This is the no-new-inspections path.", warning: false };
  } else if (baselineEnd !== null && now !== null && baselineEnd > now) {
    baseline = {
      text: `With no new inspections it would be ${formatMeasure(baselineEnd)}, higher than now: clean inspections drop off faster than violations.`,
      warning: true,
    };
  } else {
    baseline = {
      text: `With no new inspections it would be ${formatMeasure(baselineEnd)}.`,
      warning: false,
    };
  }

  const published = outlook.fmcsa_published;
  const publishedValue = published?.measures?.[key];
  const fmcsaShows =
    published?.differs?.[key] === true && typeof publishedValue === "number"
      ? `FMCSA shows ${formatMeasure(publishedValue)}`
      : null;

  return {
    key,
    name: basic.name,
    threshold: basic.threshold,
    now,
    end,
    endLabel: shortMonthYear(outlook.snapshots.at(-1)?.date),
    trend,
    delta: zero ? "no change" : formatDelta(now, end),
    values,
    scaleMax: Math.max(0, ...values.map((v) => v ?? 0), ...baselineValues.map((v) => v ?? 0)),
    nextLine,
    baseline,
    fmcsaShows,
    unreliable: outlook.defaults.power_units_source === "none" && dividesByPowerUnits(basic),
  };
}

/** The sparkline's aria-label: "Unsafe Driving measure by month: Now 0.99, Nov 0.95, …". */
export const sparklineLabel = (outlook: SmsOutlook, card: OutlookCardData): string =>
  `${card.name} measure by month: ${outlook.snapshots
    .map((s, i) => `${columnLabel(s.date, i)} ${formatMeasure(card.values[i])}`)
    .join(", ")}`;

export interface MatrixCell {
  label: string;
  value: string;
  trend: MeasureTrend;
  title: string;
}

/** One "Monthly snapshots" row: each column against the one before ("Now" never tinted). */
export function matrixRow(outlook: SmsOutlook, key: string): MatrixCell[] {
  const values = outlook.snapshots.map((s) => measureOf(s, key));
  return outlook.snapshots.map((s, i) => {
    const label = columnLabel(s.date, i);
    const value = values[i] ?? null;
    const prev = i > 0 ? (values[i - 1] ?? null) : null;
    const trend: MeasureTrend =
      i === 0 ? (value === 0 ? "zero" : "same") : compareMeasures(prev, value);
    const shown = trend === "same" && value === 0 ? "zero" : trend;
    const delta =
      i > 0 && (trend === "better" || trend === "worse") ? ` (${formatDelta(prev, value)})` : "";
    return {
      label,
      value: formatMeasure(value),
      trend: shown,
      title: `${label}: ${formatMeasure(value)}${delta}`,
    };
  });
}

const BASIS_LABEL: Record<string, string> = {
  dataqs: "DataQs",
  court: "court",
  crash_review: "crash review",
};

/** A dispute checkbox's sub line: "Counts from the Dec snapshot · DataQs". */
export function disputeSub(dispute: DisputeDefault, today: string): string {
  const basis = BASIS_LABEL[dispute.basis] ?? dispute.basis;
  const when = dispute.expected_snapshot
    ? `Counts from the ${shortMonth(dispute.expected_snapshot)} snapshot`
    : `Expected ${dayLabel(dispute.expected_on, today)}, after the last column`;
  const effect = dispute.effect === "none" ? " · changes no measure" : "";
  return `${when} · ${basis}${effect}`;
}

/** The power-unit stepper's source note; null for the normal case (history). */
export function powerUnitsSourceNote(source: string | null | undefined): string | null {
  switch (source) {
    case "census":
      return "From today’s FMCSA census: no power-unit history yet, so the average is flat.";
    case "trucks":
      return "From your trucks in Rooler: no USDOT census to read.";
    case "none":
      return "No power-unit count found: Unsafe Driving and Crash Indicator are unreliable.";
    default:
      return null;
  }
}
