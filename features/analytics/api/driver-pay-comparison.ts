/**
 * CPM vs. company-percentage pay comparison
 * (docs/guides/changes/api-changes-driver-terminations-and-pay-comparison-2026-09.md §2).
 *
 * Every row is one driver's REAL settlement data for the period — what they
 * actually made under their real contract — beside what the same miles (or the
 * same gross) would have paid at the company's own realized average for the
 * other pay type. `difference` is `simulated - actual`: positive means the other
 * structure would have cost more for that driver.
 *
 * The two top-level averages ALWAYS span the selected companies. `driverUuids`
 * / `rateType` narrow which rows come back, never the baseline they are
 * measured against — so the averages must not be re-described as "the average
 * of these rows". Over several companies each driver is simulated at their OWN
 * company's averages, which `byCompany` lists (null under one company).
 *
 * The range is scoped to `PayrollRun.period_start/end`, i.e. pay periods rather
 * than raw calendar activity, so a range that splits a pay period sees only the
 * runs whose period falls inside it.
 */

import { analyticsDriverPayRateComparisonEndpoint } from "@/shared/api/generated/analytics/analytics";

import type { AnalyticsRangeParams, ByCompany } from "../model/types";
import { mapByCompany } from "./by-company";

/** Decimal wire string → number; missing / non-numeric → null (never a fake 0). */
const numOrNull = (value: string | null | undefined): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

/** Money aggregates the backend always sends — fold a missing one to 0. */
const num = (value: string | null | undefined): number => numOrNull(value) ?? 0;

export type PayRateType = "cpm" | "percentage";

const asRateType = (value: string): PayRateType => (value === "percentage" ? "percentage" : "cpm");

export interface DriverPayComparisonRow {
  /**
   * NOT unique on its own. A driver whose contract changed mid-period gets one
   * row per rate type they were actually paid under — intentional, it reflects
   * what happened to their pay. Key rows by `rowId`, never by `driverId`.
   */
  rowId: string;
  driverId: string;
  name: string;
  actualRateType: PayRateType;
  actualPay: number;
  actualMiles: number;
  actualGross: number;
  /** Null under a zero denominator (a CPM line with no miles) — not a zero rate. */
  actualEffectiveRate: number | null;
  simulatedRateType: PayRateType;
  /** Null when the company has no realized rate for the other type this period. */
  simulatedPay: number | null;
  /** `simulated - actual`; null whenever `simulatedPay` is. */
  difference: number | null;
}

/** Realized averages — the selection's, or one company's. */
export interface PayRateAverages {
  /** Dollars per mile across every CPM pay line. */
  avgRealizedCpmRate: number | null;
  /** Percent of gross across every percentage pay line. */
  avgRealizedPercentageRate: number | null;
}

export interface DriverPayComparison extends PayRateAverages {
  rows: DriverPayComparisonRow[];
  /** Each selected company's own averages — the rates its drivers are simulated at. */
  byCompany: ByCompany<PayRateAverages>;
}

export interface DriverPayComparisonParams extends AnalyticsRangeParams {
  driverUuids?: string[];
  rateType?: PayRateType;
}

export async function getDriverPayComparison(
  params: DriverPayComparisonParams,
): Promise<DriverPayComparison> {
  const response = await analyticsDriverPayRateComparisonEndpoint({
    start_date: params.rangeStart,
    end_date: params.rangeEnd,
    ...(params.driverUuids?.length ? { driver_uuids: params.driverUuids } : {}),
    ...(params.rateType ? { rate_type: params.rateType } : {}),
  });

  return {
    avgRealizedCpmRate: numOrNull(response.avg_realized_cpm_rate),
    avgRealizedPercentageRate: numOrNull(response.avg_realized_percentage_rate),
    byCompany: mapByCompany(response.by_company, (entry) => ({
      avgRealizedCpmRate: numOrNull(entry.avg_realized_cpm_rate),
      avgRealizedPercentageRate: numOrNull(entry.avg_realized_percentage_rate),
    })),
    rows: response.rows
      .map((row) => ({
        rowId: `${row.driver_uuid}:${row.actual_rate_type}`,
        driverId: row.driver_uuid,
        name: row.driver_name,
        actualRateType: asRateType(row.actual_rate_type),
        actualPay: num(row.actual_total_pay),
        actualMiles: num(row.actual_total_miles),
        actualGross: num(row.actual_total_gross),
        actualEffectiveRate: numOrNull(row.actual_effective_rate),
        simulatedRateType: asRateType(row.simulated_rate_type),
        simulatedPay: numOrNull(row.simulated_total_pay),
        difference: numOrNull(row.difference),
      }))
      // Biggest swing first, either direction — the drivers whose pay structure
      // matters most are the ones worth looking at. Unknowns sink to the bottom.
      .sort((a, b) => Math.abs(b.difference ?? 0) - Math.abs(a.difference ?? 0)),
  };
}
