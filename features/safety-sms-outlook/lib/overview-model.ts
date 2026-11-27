import type { SafetyTone } from "@/entities/safety";
import type {
  OutlookEvent,
  SmsAlert,
  SmsCategoryCard,
  SmsOutlook,
  SmsOverviewResponse,
} from "@/shared/api/generated/models";
import { basicKeyOf } from "./basic-keys";
import { formatMeasure, outlookCard, type OutlookCardData } from "./outlook-cards";
import { dayLabel, monthYearLabel } from "./outlook-dates";
import {
  eventSentence,
  eventTouches,
  groupEventsByMonth,
  type OutlookEventTone,
} from "./outlook-events";
import { hasPercentile } from "./record-display";

/* ------------------------------------------------------------ the cards */

/**
 * One BASIC on the overview: the record's card (today's percentile, measure
 * and status) and the outlook's (the measure over the next 12 months), joined
 * on the BASIC key. Either half is null when that response is missing — the
 * record behind its flag / `carrier:read`, the outlook for HM (not shown).
 */
export interface MergedBasic {
  /** The outlook's key (`HOS`), the one `safetyBasicMeta` colours. */
  key: string;
  name: string;
  threshold: number;
  record: SmsCategoryCard | null;
  outlook: OutlookCardData | null;
}

/**
 * The record's categories in the record's order, each with its outlook; the
 * outlook's shown BASICs alone when there is no record.
 */
export function mergedBasics(
  overview: SmsOverviewResponse | undefined,
  outlook: SmsOutlook | undefined,
): MergedBasic[] {
  const basics = outlook?.basics ?? [];
  const cardFor = (key: string): OutlookCardData | null => {
    const basic = basics.find((b) => b.key === key);
    return outlook && basic?.shown ? outlookCard(outlook, basic) : null;
  };
  if (overview) {
    return overview.categories.map((record) => {
      const key = basicKeyOf(record);
      return { key, name: record.name, threshold: record.threshold, record, outlook: cardFor(key) };
    });
  }
  return basics
    .filter((b) => b.shown)
    .map((b) => ({
      key: b.key,
      name: b.name,
      threshold: b.threshold,
      record: null,
      outlook: cardFor(b.key),
    }));
}

/* ------------------------------------------------------------ the verdict */

export interface Verdict {
  tone: SafetyTone;
  headline: string;
  body: string | null;
  /** The record key of the category to open under the cards (the first alert's). */
  categoryKey: string | null;
  /** Every category over its threshold, the headline's first — each stays on screen. */
  alerts: SmsAlert[];
}

/** "At your usual pace its measure goes 0.44 → 0.34 by Oct 2027." — null for a flat or missing outlook. */
export function measureTrendSentence(card: OutlookCardData | null): string | null {
  if (!card || card.trend === "zero" || card.now === null || card.end === null) return null;
  if (card.trend === "same")
    return `At your usual pace its measure stays at ${formatMeasure(card.now)} through ${card.endLabel}.`;
  const verb = card.trend === "better" ? "falls" : "rises";
  return `At your usual pace its measure ${verb} from ${formatMeasure(card.now)} to ${formatMeasure(card.end)} by ${card.endLabel}.`;
}

/** The category nearest its threshold from below: "Vehicle Maintenance, 79 of 80". */
export function closestUnder(categories: readonly SmsCategoryCard[]): string | null {
  let best: { card: SmsCategoryCard; ratio: number } | null = null;
  for (const card of categories) {
    if (!hasPercentile(card) || card.status !== "under_threshold" || card.threshold <= 0) continue;
    const ratio = card.percentile / card.threshold;
    if (!best || ratio > best.ratio) best = { card, ratio };
  }
  return best ? `${best.card.name}, ${best.card.percentile} of ${best.card.threshold}` : null;
}

/**
 * The one sentence the page opens with: the first category over its
 * threshold (the server's alert, plus where its measure is heading), else
 * that every category is under, else what the outlook alone can say.
 */
export function verdict(
  overview: SmsOverviewResponse | undefined,
  outlook: SmsOutlook | undefined,
  cards: readonly MergedBasic[],
): Verdict {
  if (overview && !overview.in_sms) {
    return {
      tone: "muted",
      headline: `FMCSA’s SMS has no row for USDOT ${overview.dot_number}`,
      body: "No inspections in the last 24 months, so there is nothing to score yet.",
      categoryKey: null,
      alerts: [],
    };
  }
  const alerts = overview ? (overview.alerts ?? (overview.alert ? [overview.alert] : [])) : [];
  const first = alerts[0];
  if (first) {
    const card = cards.find((c) => c.record?.key === first.category_key);
    const trend = measureTrendSentence(card?.outlook ?? null);
    return {
      tone: "danger",
      headline: first.title,
      body: [first.body, trend].filter(Boolean).join(" "),
      categoryKey: first.category_key,
      alerts,
    };
  }
  if (overview) {
    const closest = closestUnder(overview.categories);
    return {
      tone: "success",
      headline: "Every category is under its intervention threshold",
      body: closest ? `Closest to its threshold: ${closest}.` : null,
      categoryKey: null,
      alerts: [],
    };
  }
  return {
    tone: "neutral",
    headline: outlook ? `Rooler’s ${outlook.months}-month outlook` : "SMS outlook",
    body: outlook
      ? `FMCSA’s method, version ${outlook.methodology_version} (${monthYearLabel(outlook.methodology_date)}). Percentiles depend on other carriers, so they aren’t projected.`
      : null,
    categoryKey: null,
    alerts: [],
  };
}

/* ------------------------------------------------------- month summaries */

export interface MonthChip {
  text: string;
  tone: OutlookEventTone;
}

export interface MonthSummary {
  snapshotDate: string;
  /** "Nov 13" / "Jan 13, 2027". */
  label: string;
  chips: MonthChip[];
  events: OutlookEvent[];
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The points a posted record adds: its `points`, or a crash's severity × time weight. */
function postedPoints(event: OutlookEvent): number {
  const p = event.params ?? {};
  const points = num(p.points);
  if (points !== null) return points;
  const severity = num(p.severity);
  const weight = num(p.time_weight);
  return severity !== null && weight !== null ? severity * weight : 0;
}

/**
 * "What changes each month", one line per month: how many points land, how
 * many records lose weight or leave, the disputes that win — so a month reads
 * at a glance and its sentences open on demand.
 */
export function monthSummaries(events: readonly OutlookEvent[], today: string): MonthSummary[] {
  return groupEventsByMonth(events).map((month) => {
    let posted = 0;
    let points = 0;
    let clean = 0;
    let drops = 0;
    let agesOut = 0;
    let won = 0;
    let assumed: number | null = null;
    let power: { from: number; to: number } | null = null;
    for (const event of month.events) {
      const p = event.params ?? {};
      switch (event.kind) {
        case "posted":
        case "expected_on_fmcsa": {
          const codes = Array.isArray(p.codes) ? p.codes.length : 0;
          if (event.subject !== "crash" && codes === 0) clean += 1;
          else {
            posted += 1;
            points += postedPoints(event);
          }
          break;
        }
        case "weight_drop":
          drops += 1;
          break;
        case "ages_out":
          agesOut += 1;
          break;
        case "dispute_won":
          won += 1;
          break;
        case "assumed_inspections":
          assumed = num(p.count);
          break;
        case "avg_power_units": {
          const from = num(p.from);
          const to = num(p.to);
          if (from !== null && to !== null) power = { from, to };
          break;
        }
        default:
          break;
      }
    }
    const chips: MonthChip[] = [];
    if (posted > 0)
      chips.push({
        text: `+${Math.round(points * 10) / 10} pts from ${plural(posted, "record", "records")}`,
        tone: "body",
      });
    if (clean > 0)
      chips.push({ text: plural(clean, "clean inspection", "clean inspections"), tone: "body" });
    if (drops > 0) chips.push({ text: `${drops} lose weight`, tone: "body" });
    if (agesOut > 0) chips.push({ text: `${agesOut} leave SMS`, tone: "body" });
    if (won > 0) chips.push({ text: plural(won, "dispute won", "disputes won"), tone: "success" });
    if (power)
      chips.push({
        text: `power units ${power.from.toFixed(1)} → ${power.to.toFixed(1)}`,
        tone: "body",
      });
    if (assumed !== null) chips.push({ text: `${assumed} clean a month assumed`, tone: "muted" });
    return {
      snapshotDate: month.snapshotDate,
      label: dayLabel(month.snapshotDate, today),
      chips,
      events: month.events,
    };
  });
}

/* ------------------------------------------------------------- upcoming */

export interface UpcomingLine {
  /** "Nov 13" — the snapshot the change lands in. */
  when: string;
  text: string;
  tone: OutlookEventTone;
}

/** The next changes that move one BASIC, oldest first — the category panel's "Coming up". */
export function upcomingFor(
  events: readonly OutlookEvent[],
  key: string,
  today: string,
  limit = 6,
): UpcomingLine[] {
  const lines: UpcomingLine[] = [];
  for (const event of events) {
    if (!eventTouches(event, key) || event.kind === "assumed_inspections") continue;
    const sentence = eventSentence(event, today);
    if (!sentence) continue;
    lines.push({ when: dayLabel(event.snapshot_date, today), ...sentence });
    if (lines.length >= limit) break;
  }
  return lines;
}
