/**
 * Reserve (margin) analytics over the typed reserve endpoints (GET +
 * `?start_date=&end_date=` query params, `Row[]` out). "Reserve" here is
 * broker pay − driver pay — the company margin (BAC-331 §7) — NOT the
 * factoring reserve on the Receivables tab.
 *
 * Money arrives as decimal strings and is parsed here, defaulting to 0
 * (a missing amount is a measured zero for sums), while `reserve_pct`
 * is a share — null stays null and renders as "—", never as 0.
 */

import { eachDayOfInterval, eachMonthOfInterval } from "date-fns";

import {
  analyticsReserveByDispatcherEndpoint,
  analyticsReserveByDriverEndpoint,
  analyticsReserveDailyEndpoint,
} from "@/shared/api/generated/analytics/analytics";
import type { ReserveByDispatcherRow, ReserveByDriverRow } from "@/shared/api/generated/models";
import { parseIsoDate, toIsoDate } from "@/shared/lib/format";

import type { AnalyticsRangeParams } from "../model/types";
// The shared daily-vs-monthly bucketing rule (API-mapper signature).
import { isMonthlyRange } from "../ui/chart-format";

/** One bucket of the reserve trend — a day, or a month on long ranges. */
export interface ReservePoint {
  /** ISO `yyyy-mm-dd`; for monthly buckets — the first day of the month. */
  date: string;
  brokerPay: number;
  driverPay: number;
  reserve: number;
}

/** One driver's / dispatcher's period totals for the breakdown tables. */
export interface ReserveBreakdownRow {
  /** Stable row key — the backend keys rows by name only. */
  id: string;
  /** The driver's / dispatcher's page (BAC-514); `null` when none stands behind the row. */
  uuid: string | null;
  name: string;
  loads: number;
  brokerPay: number;
  driverPay: number;
  reserve: number;
  /** Share of broker pay kept, percent 0–100; null when not reported. */
  reservePct: number | null;
}

const toFilters = (params: AnalyticsRangeParams) => ({
  start_date: params.rangeStart,
  end_date: params.rangeEnd,
});

/** Decimal-string amount → finite number, or null when missing/blank. */
const num = (value: string | null | undefined): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

/**
 * Reserve trend across the period. Quiet days come back missing, not zero —
 * the axis is filled so weeks and months keep their full width; an entirely
 * empty response stays `[]` so the widget can show its empty state instead
 * of a flat zero line.
 */
export async function getReserveDaily(params: AnalyticsRangeParams): Promise<ReservePoint[]> {
  const rows = await analyticsReserveDailyEndpoint(toFilters(params));

  const byDay = new Map<string, Omit<ReservePoint, "date">>();
  for (const row of rows) {
    if (!row.period) continue;
    byDay.set(row.period.slice(0, 10), {
      brokerPay: num(row.broker_pay) ?? 0,
      driverPay: num(row.driver_pay) ?? 0,
      reserve: num(row.reserve) ?? 0,
    });
  }
  if (!byDay.size) return [];

  const start = parseIsoDate(params.rangeStart);
  const end = parseIsoDate(params.rangeEnd);
  if (!start || !end) return [];

  // The endpoint is daily; ranges too long for daily points (the year view,
  // long custom slices) plot months instead — bucket and sum client-side.
  if (isMonthlyRange(start, end)) {
    const byMonth = new Map<string, ReservePoint>();
    for (const month of eachMonthOfInterval({ start, end })) {
      const iso = toIsoDate(month);
      byMonth.set(iso, { date: iso, brokerPay: 0, driverPay: 0, reserve: 0 });
    }
    for (const [day, sums] of byDay) {
      const bucket = byMonth.get(`${day.slice(0, 7)}-01`);
      if (!bucket) continue;
      bucket.brokerPay += sums.brokerPay;
      bucket.driverPay += sums.driverPay;
      bucket.reserve += sums.reserve;
    }
    return [...byMonth.values()];
  }

  return eachDayOfInterval({ start, end }).map((day): ReservePoint => {
    const iso = toIsoDate(day);
    const sums = byDay.get(iso);
    return {
      date: iso,
      brokerPay: sums?.brokerPay ?? 0,
      driverPay: sums?.driverPay ?? 0,
      reserve: sums?.reserve ?? 0,
    };
  });
}

const toBreakdownRow = (
  name: string | null | undefined,
  uuid: string | null | undefined,
  row: ReserveByDriverRow | ReserveByDispatcherRow,
  index: number,
  fallbackPrefix: string,
): ReserveBreakdownRow => ({
  // Names alone are not unique (the backend keys rows by name only) —
  // always suffix the index so React keys can't collide.
  id: `${name || fallbackPrefix}-${index}`,
  uuid: uuid ?? null,
  name: name || "—",
  loads: row.line_count ?? 0,
  brokerPay: num(row.broker_pay) ?? 0,
  driverPay: num(row.driver_pay) ?? 0,
  reserve: num(row.reserve) ?? 0,
  reservePct: num(row.reserve_pct),
});

/** Per-driver reserve totals, largest margin first. */
export async function getReserveByDriver(
  params: AnalyticsRangeParams,
): Promise<ReserveBreakdownRow[]> {
  const rows = await analyticsReserveByDriverEndpoint(toFilters(params));
  return rows
    .map((row, index) => toBreakdownRow(row.driver_name, row.driver_uuid, row, index, "driver"))
    .sort((a, b) => b.reserve - a.reserve);
}

/** Per-dispatcher reserve totals, largest margin first. */
export async function getReserveByDispatcher(
  params: AnalyticsRangeParams,
): Promise<ReserveBreakdownRow[]> {
  const rows = await analyticsReserveByDispatcherEndpoint(toFilters(params));
  return rows
    .map((row, index) =>
      toBreakdownRow(row.dispatcher_name, row.dispatcher_uuid, row, index, "dispatcher"),
    )
    .sort((a, b) => b.reserve - a.reserve);
}
