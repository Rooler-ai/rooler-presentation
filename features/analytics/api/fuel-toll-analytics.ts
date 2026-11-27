/**
 * Company-level Fuel & Toll analytics over the typed endpoints (GET
 * `?start_date=&end_date=` → `Row[]`). Mirrors `api-adapter.ts`: money and
 * gallons arrive as decimal strings and are parsed/guarded here so the
 * widgets consume clean DTOs. Money gaps collapse to 0; prices stay `null`
 * when nothing was purchased — a quiet day has no price, not a $0.00 one
 * (BAC-331).
 */

import { eachDayOfInterval, eachMonthOfInterval } from "date-fns";

import {
  analyticsCompanyFuelSpendDailyEndpoint,
  analyticsFuelByStateEndpoint,
  analyticsTollSpendDailyEndpoint,
} from "@/shared/api/generated/analytics/analytics";
import { parseIsoDate, toIsoDate } from "@/shared/lib/format";

import type { AnalyticsRangeParams } from "../model/types";
// The shared daily-vs-monthly bucketing rule (API-mapper signature).
import { isMonthlyRange } from "../ui/chart-format";
// Pure data (no React): reused only to resolve full state names.
import { US_STATE_PATHS } from "../ui/us-state-paths";

export interface FuelSpendPoint {
  /** ISO `yyyy-mm-dd`; for monthly buckets — the first day of the month. */
  date: string;
  /** Fuel spend, dollars. */
  amount: number;
  gallons: number;
  /**
   * Effective (post-discount) price: amount / gallons. `null` when nothing
   * was purchased in the bucket — renders as a gap, never as $0.00.
   */
  pricePerGallon: number | null;
}

export interface TollSpendPoint {
  /** ISO `yyyy-mm-dd`; for monthly buckets — the first day of the month. */
  date: string;
  /** Toll spend, dollars. */
  amount: number;
  transactions: number;
}

export interface FuelStateStat {
  /** 2-letter code as reported by the backend. */
  state: string;
  stateName: string;
  amount: number;
  gallons: number;
  pricePerGallon: number | null;
  /** Share of the period's fuel spend, 0–100. */
  sharePct: number | null;
}

export interface FuelTollTotals {
  fuelSpend: number;
  fuelGallons: number;
  tollSpend: number;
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

const CODE_TO_NAME = new Map(US_STATE_PATHS.map((s) => [s.code, s.name]));

interface FuelCell {
  amount: number;
  gallons: number;
}

const toFuelPoint = (date: string, cell: FuelCell | undefined): FuelSpendPoint => ({
  date,
  amount: cell?.amount ?? 0,
  gallons: cell?.gallons ?? 0,
  pricePerGallon: cell && cell.gallons > 0 ? cell.amount / cell.gallons : null,
});

/**
 * Daily fuel spend across the range. Quiet days come back missing, not zero —
 * the axis is filled so weeks and months keep their full width; ranges too
 * long for daily points (the year view, long custom slices) bucket by month.
 */
export async function getFuelSpendSeries(params: AnalyticsRangeParams): Promise<FuelSpendPoint[]> {
  const rows = await analyticsCompanyFuelSpendDailyEndpoint(toFilters(params));
  const byDay = new Map<string, FuelCell>();
  for (const row of rows) {
    if (!row.period) continue;
    const day = row.period.slice(0, 10);
    const cell = byDay.get(day) ?? { amount: 0, gallons: 0 };
    cell.amount += num(row.fuel_cost) ?? 0;
    cell.gallons += num(row.gallons) ?? 0;
    byDay.set(day, cell);
  }

  const start = parseIsoDate(params.rangeStart);
  const end = parseIsoDate(params.rangeEnd);
  if (!start || !end) return [];

  if (isMonthlyRange(start, end)) {
    const byMonth = new Map<string, FuelCell>();
    for (const month of eachMonthOfInterval({ start, end })) {
      byMonth.set(toIsoDate(month), { amount: 0, gallons: 0 });
    }
    for (const [day, cell] of byDay) {
      const bucket = byMonth.get(`${day.slice(0, 7)}-01`);
      if (bucket) {
        bucket.amount += cell.amount;
        bucket.gallons += cell.gallons;
      }
    }
    return [...byMonth.entries()].map(([date, cell]) => toFuelPoint(date, cell));
  }

  return eachDayOfInterval({ start, end }).map((day) => {
    const iso = toIsoDate(day);
    return toFuelPoint(iso, byDay.get(iso));
  });
}

/** Daily toll spend across the range; same axis-fill and month-bucket rules. */
export async function getTollSpendSeries(params: AnalyticsRangeParams): Promise<TollSpendPoint[]> {
  const rows = await analyticsTollSpendDailyEndpoint(toFilters(params));
  const byDay = new Map<string, TollSpendPoint>();
  for (const row of rows) {
    if (!row.period) continue;
    const day = row.period.slice(0, 10);
    const cell = byDay.get(day) ?? { date: day, amount: 0, transactions: 0 };
    cell.amount += num(row.toll_cost) ?? 0;
    cell.transactions += row.txn_count ?? 0;
    byDay.set(day, cell);
  }

  const start = parseIsoDate(params.rangeStart);
  const end = parseIsoDate(params.rangeEnd);
  if (!start || !end) return [];

  if (isMonthlyRange(start, end)) {
    const byMonth = new Map<string, TollSpendPoint>();
    for (const month of eachMonthOfInterval({ start, end })) {
      const iso = toIsoDate(month);
      byMonth.set(iso, { date: iso, amount: 0, transactions: 0 });
    }
    for (const [day, cell] of byDay) {
      const bucket = byMonth.get(`${day.slice(0, 7)}-01`);
      if (bucket) {
        bucket.amount += cell.amount;
        bucket.transactions += cell.transactions;
      }
    }
    return [...byMonth.values()];
  }

  return eachDayOfInterval({ start, end }).map(
    (day): TollSpendPoint =>
      byDay.get(toIsoDate(day)) ?? { date: toIsoDate(day), amount: 0, transactions: 0 },
  );
}

/** Fuel purchases grouped by state, largest spend first. */
export async function getFuelByState(params: AnalyticsRangeParams): Promise<FuelStateStat[]> {
  const rows = await analyticsFuelByStateEndpoint(toFilters(params));
  const totalAmount = rows.reduce((sum, row) => sum + (num(row.fuel_cost) ?? 0), 0);
  return rows
    .map((row): FuelStateStat => {
      const code = row.state.trim().toUpperCase();
      const amount = num(row.fuel_cost) ?? 0;
      const gallons = num(row.gallons) ?? 0;
      return {
        state: code || "—",
        stateName: CODE_TO_NAME.get(code) ?? (code || "—"),
        amount,
        gallons,
        pricePerGallon: num(row.avg_price_per_gallon) ?? (gallons > 0 ? amount / gallons : null),
        sharePct: num(row.share_pct) ?? (totalAmount > 0 ? (amount / totalAmount) * 100 : null),
      };
    })
    .sort((a, b) => b.amount - a.amount);
}

/** Period totals — feeds the KPI cards' "vs last …" trend for the PREVIOUS range. */
export async function getFuelTollTotals(params: AnalyticsRangeParams): Promise<FuelTollTotals> {
  const filters = toFilters(params);
  const [fuelRows, tollRows] = await Promise.all([
    analyticsCompanyFuelSpendDailyEndpoint(filters),
    analyticsTollSpendDailyEndpoint(filters),
  ]);
  return {
    fuelSpend: fuelRows.reduce((sum, row) => sum + (num(row.fuel_cost) ?? 0), 0),
    fuelGallons: fuelRows.reduce((sum, row) => sum + (num(row.gallons) ?? 0), 0),
    tollSpend: tollRows.reduce((sum, row) => sum + (num(row.toll_cost) ?? 0), 0),
  };
}
