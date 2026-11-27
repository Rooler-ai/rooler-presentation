/**
 * Safety analytics mappers (BAC-331 tail + BAC-514, the Safety tab): the
 * period's company-wide summary, the per-driver list, one unit's claims and
 * inspections, and the monthly safety cost — the `/analytics/` safety
 * endpoints only. Counts arrive as plain
 * numbers; dollar amounts arrive as decimal JSON strings (house convention)
 * and are parsed here — an unparseable amount stays null (rendered "—"),
 * summed monthly costs fold to 0.
 */

import {
  analyticsDriverSafetySummaryEndpoint,
  analyticsSafetyCostByMonthEndpoint,
  analyticsSafetySummaryEndpoint,
  analyticsVehicleClaimsBalanceEndpoint,
  analyticsVehicleInspectionSummaryEndpoint,
} from "@/shared/api/generated/analytics/analytics";
import type {
  DriverSafetySummaryRow,
  PageDriverSafetySummaryRow,
  SafetySummaryRow,
} from "@/shared/api/generated/models";

import type { ByCompany } from "../model/types";
import { mapByCompany } from "./by-company";

/** Decimal wire string → number; missing/non-numeric stays null ("—"). */
const numOrNull = (value: string | null | undefined): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

/** Decimal wire string → number, folding missing to 0 (summed money only). */
const num = (value: string | null | undefined): number => numOrNull(value) ?? 0;

export interface SafetyCostMonth {
  /** ISO month start ("2026-03-01") straight from the row. */
  month: string;
  claimsCost: number;
  inspectionsCost: number;
  totalCost: number;
  claimsCount: number | null;
  inspectionsCount: number | null;
}

export const getSafetyCostByMonth = async (params: {
  rangeStart: string;
  rangeEnd: string;
}): Promise<SafetyCostMonth[]> => {
  const rows = await analyticsSafetyCostByMonthEndpoint({
    start_date: params.rangeStart,
    end_date: params.rangeEnd,
  });
  return rows
    .map((row): SafetyCostMonth => ({
      month: row.month,
      claimsCost: num(row.claims_cost),
      inspectionsCost: num(row.inspections_cost),
      totalCost: num(row.total_cost),
      claimsCount: row.claims_count,
      inspectionsCount: row.inspections_count,
    }))
    .sort((a, b) => a.month.localeCompare(b.month));
};

/* ------------------------------ per vehicle ------------------------------ */

export type SafetyVehicleType = "truck" | "trailer";

export interface VehicleSafetyCards {
  /** Claims balance (`vehicle-claims-balance`): what the unit's claims hold. */
  balance: number | null;
  balanceCases: number;
  openClaimsCount: number;
  openClaimsAmount: number | null;
  closedClaimsCount: number;
  closedClaimsAmount: number | null;
  /** Inspections (`vehicle-inspection-summary`) in the period, against the one before. */
  inspectionsThisPeriod: number;
  inspectionsPrevPeriod: number;
  passed: number;
  failed: number;
  passRatePct: number | null;
  inspectionCost: number | null;
  overdue: number;
}

/**
 * One unit's safety cut for the period — two endpoints, both keyed by the
 * vehicle, read together so the card loads as one. The claims balance takes
 * the period as optional and is sent it, so both halves cover the same days.
 */
export const getVehicleSafetyCards = async (params: {
  rangeStart: string;
  rangeEnd: string;
  vehicleType: SafetyVehicleType;
  vehicleId: string;
}): Promise<VehicleSafetyCards> => {
  const query = {
    vehicle_type: params.vehicleType,
    vehicle_id: params.vehicleId,
    start_date: params.rangeStart,
    end_date: params.rangeEnd,
  };
  const [claims, inspections] = await Promise.all([
    analyticsVehicleClaimsBalanceEndpoint(query),
    analyticsVehicleInspectionSummaryEndpoint(query),
  ]);
  return {
    balance: numOrNull(claims.balance),
    balanceCases: claims.balance_cases,
    openClaimsCount: claims.open_claims_cases,
    openClaimsAmount: numOrNull(claims.open_claims_amount),
    closedClaimsCount: claims.closed_claims_cases,
    closedClaimsAmount: numOrNull(claims.closed_claims_amount),
    inspectionsThisPeriod: inspections.this_period_count,
    inspectionsPrevPeriod: inspections.prev_period_count,
    passed: inspections.passed,
    failed: inspections.failed,
    passRatePct: numOrNull(inspections.pass_rate_pct),
    inspectionCost: numOrNull(inspections.inspection_cost),
    overdue: inspections.overdue,
  };
};

/* ----------------------------- the period ------------------------------- */

/** `GET /analytics/safety-summary` — the selection's figures for the period (BAC-514). */
export interface SafetySummaryFigures {
  /** Claims open at the END of the period (incident on or before it, not closed by it). */
  openClaimsCount: number;
  openClaimsAmount: number | null;
  /** Claims closed in the period (`closed_at` inside it). */
  closedClaimsCount: number;
  closedClaimsAmount: number | null;
  /** Inspections in the period, report-only ones included (as the cost chart counts them). */
  inspections: number;
  cleanInspections: number;
  /** clean ÷ inspections × 100; `null` with no inspections. */
  cleanRatePct: number | null;
  /** Violations still counting in the period (the Violations board's own scoring). */
  violations: number;
  /** Rooler's SMS estimate for the period. */
  smsPoints: number;
  /** Claims + inspections cost = the sum of `safety-cost-by-month` over the period. */
  safetyCost: number | null;
}

export interface SafetySummary extends SafetySummaryFigures {
  byCompany: ByCompany<SafetySummaryFigures>;
}

const safetyFigures = (row: SafetySummaryRow): SafetySummaryFigures => ({
  openClaimsCount: row.open_claims_count,
  openClaimsAmount: numOrNull(row.open_claims_amount),
  closedClaimsCount: row.closed_claims_count,
  closedClaimsAmount: numOrNull(row.closed_claims_amount),
  inspections: row.inspections_count,
  cleanInspections: row.clean_inspections_count,
  cleanRatePct: numOrNull(row.clean_rate_pct),
  violations: row.violations_count,
  smsPoints: row.sms_points,
  safetyCost: numOrNull(row.safety_cost),
});

export const getSafetySummary = async (params: {
  rangeStart: string;
  rangeEnd: string;
}): Promise<SafetySummary> => {
  const row = await analyticsSafetySummaryEndpoint({
    start_date: params.rangeStart,
    end_date: params.rangeEnd,
  });
  return {
    ...safetyFigures(row),
    byCompany: mapByCompany(row.by_company, (entry) => safetyFigures(entry.summary)),
  };
};

/* ----------------------------- per driver ------------------------------- */

/** One row of `GET /analytics/driver-safety-summary` (BAC-514). */
export interface DriverSafetyRow {
  driverUuid: string;
  name: string;
  company: { uuid: string; name: string } | null;
  totalCases: number;
  totalAmount: number | null;
  openClaimsCount: number;
  openClaimsAmount: number | null;
  closedClaimsCount: number;
  closedClaimsAmount: number | null;
  cleanInspectionsCount: number;
  cleanInspectionsAmount: number | null;
  uncleanInspectionsCount: number;
  uncleanInspectionsAmount: number | null;
  violations: number;
  smsPoints: number;
  /** 0–100 as the driver's inspection score; `null` when it can't be read. */
  inspectionScore: number | null;
}

export const mapDriverSafetyRow = (row: DriverSafetySummaryRow): DriverSafetyRow => ({
  driverUuid: row.driver_uuid,
  name: row.driver_name,
  company: row.company ? { uuid: row.company.uuid, name: row.company.name } : null,
  totalCases: row.total_cases,
  totalAmount: numOrNull(row.total_amount),
  openClaimsCount: row.open_claims_count,
  openClaimsAmount: numOrNull(row.open_claims_amount),
  closedClaimsCount: row.closed_claims_count,
  closedClaimsAmount: numOrNull(row.closed_claims_amount),
  cleanInspectionsCount: row.clean_inspections_count,
  cleanInspectionsAmount: numOrNull(row.clean_inspections_amount),
  uncleanInspectionsCount: row.unclean_inspections_count,
  uncleanInspectionsAmount: numOrNull(row.unclean_inspections_amount),
  violations: row.violations_count,
  smsPoints: row.sms_points,
  inspectionScore: row.inspection_score ?? null,
});

export interface DriverSafetyPageParams {
  rangeStart: string;
  rangeEnd: string;
  page: number;
  limit: number;
  search?: string;
  /** The panel's `filters` JSON. */
  filters?: string;
  sort?: string;
  /** Also list every active driver with nothing in the period. */
  includeEmpty?: boolean;
}

/** One page of the per-driver list, the rows mapped, the envelope's `meta` kept for paging. */
export const getDriverSafetyPage = async (
  params: DriverSafetyPageParams,
): Promise<{ items: DriverSafetyRow[]; meta: PageDriverSafetySummaryRow["meta"] }> => {
  const page = await analyticsDriverSafetySummaryEndpoint({
    start_date: params.rangeStart,
    end_date: params.rangeEnd,
    page: params.page,
    limit: params.limit,
    search: params.search || undefined,
    filters: params.filters || undefined,
    sort: params.sort || undefined,
    include_empty: params.includeEmpty || undefined,
  });
  return { items: (page.items ?? []).map(mapDriverSafetyRow), meta: page.meta };
};
