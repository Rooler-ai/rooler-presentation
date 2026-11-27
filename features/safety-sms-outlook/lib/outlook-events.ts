import type { OutlookEvent } from "@/shared/api/generated/models";

import { dayLabel, monthName } from "./outlook-dates";

/** How an event row reads: body text, green (a dispute won) or secondary (the assumption). */
export type OutlookEventTone = "body" | "success" | "muted";

export interface OutlookEventText {
  text: string;
  tone: OutlookEventTone;
}

type Params = Record<string, unknown>;

const isRecord = (v: unknown): v is Params =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x !== "") : [];
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const oneDecimal = (n: number) => n.toFixed(1);

/**
 * Who a violation event is about: the driver's name, else the report number,
 * else the state. The params carry no unit label (a truck / trailer line has
 * only the inspection's driver), so a vehicle violation reads by the driver too.
 */
function inspectionWho(p: Params): string {
  const driver = isRecord(p.driver) ? (str(p.driver.full_name) ?? str(p.driver.name)) : null;
  if (driver) return driver;
  const report = str(p.report_number);
  if (report) return `report ${report}`;
  return str(p.state) ?? "an inspection";
}

/** "Houston crash" — the params' city, else the state, else just "Crash". */
function crashName(p: Params, capital = true): string {
  const place = str(p.city) ?? str(p.state);
  if (place) return `${place} crash`;
  return capital ? "Crash" : "crash";
}

/** "TN inspection" — the params have the state but no city. */
function inspectionName(p: Params): string {
  const state = str(p.state);
  return state ? `${state} inspection` : "Inspection";
}

const codesOf = (p: Params): string => strings(p.codes).join(", ");

const weightChange = (p: Params, date: string): string =>
  `weight ${num(p.weight_from) ?? "?"} → ${num(p.weight_to) ?? "?"} on ${date}`;

const BASIS_LABEL: Record<string, string> = {
  dataqs: "DataQs",
  court: "court",
  crash_review: "review",
};

function disputeSentence(p: Params, today: string): string {
  const title = str(p.title) ?? str(p.number) ?? "Dispute";
  const codes = codesOf(p);
  const basis = BASIS_LABEL[str(p.basis) ?? ""] ?? "the dispute";
  switch (str(p.effect)) {
    case "inspection_removed": {
      const violations = num(p.violations) ?? 0;
      const inspections = num(p.inspections) ?? 1;
      return `${title}: inspection removed, ${plural(violations, "violation", "violations")} and ${plural(inspections, "inspection", "inspections")} come off.`;
    }
    case "violation_removed":
      return `${title}: ${codes || "the violation"} removed after ${basis}.`;
    case "oos_removed":
      return `${title}: ${codes || "the violation"} loses its out-of-service flag: severity ${num(p.severity_from) ?? "?"} → ${num(p.severity_to) ?? "?"}.`;
    case "severity_changed":
      return `${title}: ${codes || "the violation"} severity ${num(p.severity_from) ?? "?"} → ${num(p.severity_to) ?? "?"}.`;
    case "crash_removed":
      return `${title}: found not preventable, removed from the Crash Indicator.`;
    default: {
      const on = dayLabel(p.expected_on, today);
      return on ? `${title}: assumed won on ${on}.` : `${title}: assumed won.`;
    }
  }
}

/**
 * One "What changes each month" row from a structured event (handoff 09 kinds).
 * `today` is the response's `today` (the year rule). An unknown kind → null.
 */
export function eventSentence(event: OutlookEvent, today: string): OutlookEventText | null {
  const p: Params = event.params ?? {};
  const on = dayLabel(event.date, today);
  const isCrash = event.subject === "crash";

  switch (event.kind) {
    case "weight_drop":
      if (isCrash) {
        return {
          text: `${crashName(p)} (${dayLabel(p.occurred_on, today)}): ${weightChange(p, on)}.`,
          tone: "body",
        };
      }
      return {
        text: `${codesOf(p)} · ${inspectionWho(p)} (${dayLabel(p.inspection_date, today)}): ${weightChange(p, on)}.`,
        tone: "body",
      };
    case "ages_out":
      if (isCrash) {
        return {
          text: `${crashName(p)} (${dayLabel(p.occurred_on, today)}): leaves SMS on ${on}.`,
          tone: "body",
        };
      }
      return {
        text: `${codesOf(p)} · ${inspectionWho(p)} (${dayLabel(p.inspection_date, today)}): leaves SMS on ${on}.`,
        tone: "body",
      };
    case "posted":
    case "expected_on_fmcsa": {
      const verb = event.kind === "posted" ? "posted" : "expected on FMCSA";
      if (isCrash) {
        const severity = num(p.severity);
        const weight = num(p.time_weight);
        const adds =
          severity !== null && weight !== null
            ? `adds ${severity} × ${weight}`
            : `adds ${plural(num(p.points) ?? 0, "point", "points")}`;
        return {
          text: `${crashName(p)} (${dayLabel(p.occurred_on, today)}) ${verb}: ${adds}.`,
          tone: "body",
        };
      }
      const codes = codesOf(p);
      const head = `${inspectionName(p)} (${dayLabel(p.inspection_date, today)}) ${verb}`;
      return {
        text: codes
          ? `${head}: ${codes}, ${plural(num(p.points) ?? 0, "point", "points")}.`
          : `${head}: one more clean inspection.`,
        tone: "body",
      };
    }
    case "avg_power_units": {
      const from = num(p.from);
      const to = num(p.to);
      if (from === null || to === null) return null;
      const divide = to >= from ? "divide by more" : "divide by less";
      return {
        text: `Average power units ${oneDecimal(from)} → ${oneDecimal(to)}: Unsafe Driving and Crash Indicator ${divide}.`,
        tone: "body",
      };
    }
    case "assumed_inspections": {
      const n = num(p.count) ?? 0;
      return {
        text: `${plural(n, "clean inspection", "clean inspections")} a month from ${on}, as assumed.`,
        tone: "muted",
      };
    }
    case "dispute_won":
      return { text: disputeSentence(p, today), tone: "success" };
    default:
      return null;
  }
}

/** Whether an event moves a BASIC: its own `basic`, or a multi-BASIC event listing it. */
export const eventTouches = (event: OutlookEvent, key: string): boolean =>
  event.basic === key ||
  ((event.basic === null || event.basic === undefined) &&
    strings(event.params?.basics).includes(key));

/** The card's "Next:" event: the first that moves this BASIC. */
export const nextEventFor = (events: readonly OutlookEvent[], key: string): OutlookEvent | null =>
  events.find((event) => eventTouches(event, key)) ?? null;

export interface OutlookEventMonth {
  snapshotDate: string;
  events: OutlookEvent[];
}

/**
 * Events by snapshot, in server order; only months with events. The assumed
 * inspections repeat every month — only the first is listed.
 */
export function groupEventsByMonth(events: readonly OutlookEvent[]): OutlookEventMonth[] {
  const months: OutlookEventMonth[] = [];
  let assumedShown = false;
  for (const event of events) {
    if (event.kind === "assumed_inspections") {
      if (assumedShown) continue;
      assumedShown = true;
    }
    const last = months.at(-1);
    if (last && last.snapshotDate === event.snapshot_date) last.events.push(event);
    else months.push({ snapshotDate: event.snapshot_date, events: [event] });
  }
  return months;
}

/**
 * The records on their way to FMCSA, one line each — "the Oct 17 TN inspection
 * from November", "the Oct 11 Houston crash from January".
 */
export function onTheirWayItems(events: readonly OutlookEvent[], today: string): string[] {
  return events
    .filter((e) => e.kind === "posted" || e.kind === "expected_on_fmcsa")
    .map((e) => {
      const p: Params = e.params ?? {};
      const when = monthName(e.snapshot_date);
      if (e.subject === "crash") {
        return `the ${dayLabel(p.occurred_on, today)} ${crashName(p, false)} from ${when}`;
      }
      const state = str(p.state);
      return `the ${dayLabel(p.inspection_date, today)} ${state ? `${state} ` : ""}inspection from ${when}`;
    });
}

/**
 * The assumptions footnote's tail: the records on their way to FMCSA —
 * "the Oct 17 TN inspection from November and the Oct 11 Houston crash from January".
 */
export function onTheirWay(events: readonly OutlookEvent[], today: string): string | null {
  const parts = onTheirWayItems(events, today);
  if (parts.length === 0) return null;
  if (parts.length === 1) return parts[0]!;
  return `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
}
