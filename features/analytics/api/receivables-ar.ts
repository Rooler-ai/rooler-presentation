/**
 * AR half of the Receivables tab (BAC-331 §6): mappers from the typed
 * analytics endpoints (GET `?start_date=&end_date=` → `Row[]`) into clean
 * domain DTOs. Null discipline: money gaps collapse to 0 (amounts arrive as
 * decimal strings and are parsed here), counts and percentages keep `null` =
 * "no data" (rendered as "—", never `?? 0`).
 */

import { eachDayOfInterval, eachMonthOfInterval } from "date-fns";

import {
  analyticsArCollectionsDailyEndpoint,
  analyticsArInvoiceAgingEndpoint,
  analyticsArInvoicesSubmittedDailyEndpoint,
  analyticsArInvoicesUpcomingEndpoint,
  analyticsOtherDepositsDailyEndpoint,
} from "@/shared/api/generated/analytics/analytics";
import { parseIsoDate, toIsoDate } from "@/shared/lib/format";

// The shared daily-vs-monthly bucketing rule (API-mapper signature).
import { isMonthlyRange } from "../ui/chart-format";

/** Every AR analytics endpoint takes the same two query params. */
export interface ArRangeFilters {
  start_date: string;
  end_date: string;
}

/** Decimal-string amount → finite number, or null when missing/blank. */
const num = (value: string | null | undefined): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

/* ------------------------------- aging ---------------------------------- */

export type ArAgingBucketKey = "current" | "1-30" | "31-60" | "61-90" | "90+";

export interface ArAgingBucket {
  /** Canonical bucket key; unknown backend ranges keep their raw label as key. */
  key: string;
  label: string;
  outstanding: number;
  invoiceCount: number | null;
  sharePct: number | null;
}

const AGING_ORDER: { key: ArAgingBucketKey; label: string }[] = [
  { key: "current", label: "Current" },
  { key: "1-30", label: "1–30 days" },
  { key: "31-60", label: "31–60 days" },
  { key: "61-90", label: "61–90 days" },
  { key: "90+", label: "90+ days" },
];

/** `"Current"` / `"1-30"` / `"1 – 30"` / `"over 90"` → canonical key (or null). */
const canonicalAgeKey = (raw: string): ArAgingBucketKey | null => {
  const s = raw.trim().toLowerCase().replace(/\s+/g, "").replace(/[–—]/g, "-");
  if (s.includes("current") || s === "0") return "current";
  if (s.startsWith("1-30") || s === "0-30") return "1-30";
  if (s.startsWith("31-60")) return "31-60";
  if (s.startsWith("61-90")) return "61-90";
  if (s.includes("90+") || s.includes(">90") || s.includes("over90") || s.startsWith("91"))
    return "90+";
  return null;
};

/** Null-preserving sum: `null + null = null`, otherwise nulls drop out. */
const addNullable = (a: number | null, b: number | null | undefined): number | null => {
  if (a === null && (b === null || b === undefined)) return null;
  return (a ?? 0) + (b ?? 0);
};

/**
 * Aging buckets in canonical current → 90+ order. Buckets start at
 * `invoiceCount`/`sharePct` null — "not reported" must not read as a counted
 * zero; accumulation only lands a 0 when the backend actually sent one. An
 * empty response means "nothing outstanding" and comes back as `[]` for the
 * empty state.
 */
export async function getArInvoiceAging(filters: ArRangeFilters): Promise<ArAgingBucket[]> {
  const rows = await analyticsArInvoiceAgingEndpoint(filters);
  if (rows.length === 0) return [];

  const byKey = new Map<string, ArAgingBucket>();
  for (const { key, label } of AGING_ORDER) {
    byKey.set(key, { key, label, outstanding: 0, invoiceCount: null, sharePct: null });
  }

  const extras: ArAgingBucket[] = [];
  for (const row of rows) {
    const raw = row.age_range ?? "Unspecified";
    const key = canonicalAgeKey(raw);
    let bucket = key ? byKey.get(key) : undefined;
    if (!bucket) {
      bucket = extras.find((b) => b.key === raw);
      if (!bucket) {
        bucket = { key: raw, label: raw, outstanding: 0, invoiceCount: null, sharePct: null };
        extras.push(bucket);
      }
    }
    bucket.outstanding += num(row.outstanding) ?? 0;
    bucket.invoiceCount = addNullable(bucket.invoiceCount, row.invoice_count);
    bucket.sharePct = addNullable(bucket.sharePct, num(row.share_pct));
  }

  return [...AGING_ORDER.map(({ key }) => byKey.get(key)!), ...extras];
}

/* ----------------------- invoiced vs collected --------------------------- */

export interface ArFlowPoint {
  /** ISO `yyyy-mm-dd`; for monthly buckets — the first day of the month. */
  date: string;
  invoiced: number;
  collected: number;
}

export interface ArFlowSeries {
  points: ArFlowPoint[];
  /** False when both endpoints returned zero rows — drives the empty state. */
  hasData: boolean;
}

const sumByDay = <T extends { period?: string | null }>(
  rows: T[],
  pick: (row: T) => number,
): Map<string, number> => {
  const byDay = new Map<string, number>();
  for (const row of rows) {
    if (!row.period) continue;
    const day = row.period.slice(0, 10);
    byDay.set(day, (byDay.get(day) ?? 0) + pick(row));
  }
  return byDay;
};

/**
 * Submitted vs collected dollars on one axis. Quiet days come back missing,
 * not zero — the axis is filled so the fact-vs-billed gap reads day by day;
 * year (and long custom) ranges bucket client-side into months.
 */
export async function getArInvoicedVsCollected(filters: ArRangeFilters): Promise<ArFlowSeries> {
  const [submitted, collected] = await Promise.all([
    analyticsArInvoicesSubmittedDailyEndpoint(filters),
    analyticsArCollectionsDailyEndpoint(filters),
  ]);

  const start = parseIsoDate(filters.start_date);
  const end = parseIsoDate(filters.end_date);
  if (!start || !end) return { points: [], hasData: false };

  const invoicedByDay = sumByDay(submitted, (row) => num(row.invoiced_amount) ?? 0);
  const collectedByDay = sumByDay(collected, (row) => num(row.collected_amount) ?? 0);

  if (isMonthlyRange(start, end)) {
    const byMonth = new Map<string, ArFlowPoint>();
    for (const month of eachMonthOfInterval({ start, end })) {
      const iso = toIsoDate(month);
      byMonth.set(iso, { date: iso, invoiced: 0, collected: 0 });
    }
    const fold = (byDay: Map<string, number>, field: "invoiced" | "collected") => {
      for (const [day, amount] of byDay) {
        const bucket = byMonth.get(`${day.slice(0, 7)}-01`);
        if (bucket) bucket[field] += amount;
      }
    };
    fold(invoicedByDay, "invoiced");
    fold(collectedByDay, "collected");
    const monthPoints = [...byMonth.values()].map((p) => ({
      ...p,
      invoiced: Math.round(p.invoiced),
      collected: Math.round(p.collected),
    }));
    return {
      points: monthPoints,
      // Rows of zeros are the backend's day-filling, not activity.
      hasData: monthPoints.some((p) => p.invoiced > 0 || p.collected > 0),
    };
  }

  const dayPoints = eachDayOfInterval({ start, end }).map((day): ArFlowPoint => {
    const iso = toIsoDate(day);
    return {
      date: iso,
      invoiced: Math.round(invoicedByDay.get(iso) ?? 0),
      collected: Math.round(collectedByDay.get(iso) ?? 0),
    };
  });
  return {
    points: dayPoints,
    hasData: dayPoints.some((p) => p.invoiced > 0 || p.collected > 0),
  };
}

/* ------------------------------ upcoming --------------------------------- */

export interface ArUpcomingEntry {
  /** ISO `yyyy-mm-dd` due date. */
  date: string;
  invoiceCount: number | null;
  expected: number;
  overdue: number;
}

/** Expected collections by due date, ascending — the cash forecast list. */
export async function getArInvoicesUpcoming(filters: ArRangeFilters): Promise<ArUpcomingEntry[]> {
  const rows = await analyticsArInvoicesUpcomingEndpoint(filters);
  const byDate = new Map<string, ArUpcomingEntry>();
  for (const row of rows) {
    if (!row.period) continue;
    const date = row.period.slice(0, 10);
    const entry = byDate.get(date) ?? { date, invoiceCount: null, expected: 0, overdue: 0 };
    entry.expected += num(row.expected_amount) ?? 0;
    entry.overdue += num(row.overdue_amount) ?? 0;
    // `invoice_count` is a required number now — the count always accumulates.
    entry.invoiceCount = addNullable(entry.invoiceCount, row.invoice_count);
    byDate.set(date, entry);
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/* ---------------------------- other deposits ------------------------------ */

export interface OtherDepositDay {
  date: string;
  amount: number;
  count: number | null;
}

export interface OtherDepositsSummary {
  total: number;
  /** Null when the backend reported no counts at all (no data ≠ zero). */
  count: number | null;
  /** Ascending by date; empty when nothing landed in the period. */
  days: OtherDepositDay[];
}

/** Non-load receipts across the period: total, count, and the day list. */
export async function getOtherDeposits(filters: ArRangeFilters): Promise<OtherDepositsSummary> {
  const rows = await analyticsOtherDepositsDailyEndpoint(filters);
  const days = rows
    .filter((row) => Boolean(row.period))
    .map((row): OtherDepositDay => ({
      date: row.period.slice(0, 10),
      amount: num(row.amount) ?? 0,
      count: row.deposit_count ?? null,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  let count: number | null = null;
  for (const day of days) count = addNullable(count, day.count);

  return {
    total: days.reduce((sum, day) => sum + day.amount, 0),
    count,
    days,
  };
}
