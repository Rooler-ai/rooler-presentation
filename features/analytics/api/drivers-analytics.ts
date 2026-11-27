/**
 * Drivers tab data layer (BAC-331 §3): typed analytics endpoints → clean DTOs.
 *
 * Null semantics: `null` = "not measured" and SURVIVES the mapping — the UI
 * renders "—" for it. `0` is a real measured zero. Decimal money/rates arrive
 * as JSON strings and are parsed here, keeping null for missing values. No
 * `?? 0` except inside comparisons, where nulls are explicitly ordered last.
 */

import {
  analyticsDriverPnlSummaryEndpoint,
  analyticsDriverRolePerformanceEndpoint,
} from "@/shared/api/generated/analytics/analytics";
import { titleCase } from "@/shared/lib/format";

/** Decimal wire string → number; missing/non-numeric stays null ("not measured"). */
const numOrNull = (value: string | null | undefined): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export interface DriversRangeParams {
  rangeStart: string;
  rangeEnd: string;
}

/** Contract-type slugs the backend groups drivers by. */
export const CONTRACT_TYPE_LABELS: Record<string, string> = {
  company_cpm: "Company CPM",
  company_percentage: "Company %",
  lease_operator: "Lease operator",
  lease_owner: "Lease owner",
  owner_operator: "Owner operator",
};

const contractTypeLabel = (role: string | null | undefined): string | null =>
  role ? (CONTRACT_TYPE_LABELS[role] ?? titleCase(role)) : null;

export interface DriverPnl {
  /** Stable list key — the backend keys rows by name only. */
  driverId: string;
  /** The driver's and the truck's pages (BAC-514); `null` when none stands behind the row. */
  driverUuid: string | null;
  truckUuid: string | null;
  name: string;
  contractType: string | null;
  dispatcherName: string | null;
  truckNumber: string | null;
  days: number | null;
  gross: number | null;
  miles: number | null;
  rpm: number | null;
  salary: number | null;
  totalDeductions: number | null;
  totalExpenses: number | null;
  pnl: number | null;
  /** pnl / gross, computed here — the row carries no margin field. */
  marginPct: number | null;
}

/** Descending with nulls last — profit ranking must not treat "no data" as $0. */
const byDesc = (a: number | null, b: number | null): number => {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return b - a;
};

const marginPct = (pnl: number | null, gross: number | null): number | null =>
  pnl !== null && gross !== null && gross !== 0 ? (pnl / gross) * 100 : null;

const toFilters = (params: DriversRangeParams) => ({
  start_date: params.rangeStart,
  end_date: params.rangeEnd,
});

/** Per-driver P&L rows, ranked by profit (nulls last). */
export async function getDriverPnlSummary(params: DriversRangeParams): Promise<DriverPnl[]> {
  const rows = await analyticsDriverPnlSummaryEndpoint(toFilters(params));
  return rows
    .map((row, index): DriverPnl => {
      const gross = numOrNull(row.gross);
      const pnl = numOrNull(row.pnl);
      return {
        // Names alone are not unique (the backend keys rows by name only) —
        // always suffix the index so React keys can't collide.
        driverId: `${row.driver_name}-${index}`,
        driverUuid: row.driver_uuid ?? null,
        truckUuid: row.truck_uuid ?? null,
        name: row.driver_name,
        contractType: contractTypeLabel(row.role),
        dispatcherName: row.dispatcher_name ?? null,
        truckNumber: row.truck_number ?? null,
        days: row.days,
        gross,
        miles: numOrNull(row.miles),
        rpm: numOrNull(row.rpm),
        salary: numOrNull(row.salary),
        totalDeductions: numOrNull(row.total_deductions),
        totalExpenses: numOrNull(row.total_expenses),
        pnl,
        marginPct: marginPct(pnl, gross),
      };
    })
    .sort((a, b) => byDesc(a.pnl, b.pnl));
}

export interface DriverRolePerformance {
  role: string;
  label: string;
  drivers: number | null;
  trips: number | null;
  gross: number | null;
  totalExpenses: number | null;
  pnl: number | null;
  marginPct: number | null;
  totalMiles: number | null;
  rpm: number | null;
  avgGrossPerDriver: number | null;
  avgExpensesPerDriver: number | null;
  avgProfitPerDriver: number | null;
}

/** Contract-type comparison, ranked by profit per driver (nulls last). */
export async function getDriverRolePerformance(
  params: DriversRangeParams,
): Promise<DriverRolePerformance[]> {
  const rows = await analyticsDriverRolePerformanceEndpoint(toFilters(params));
  return rows
    .map((row): DriverRolePerformance => ({
      role: row.role,
      label: contractTypeLabel(row.role) ?? "Unspecified",
      drivers: row.drivers,
      trips: row.trips,
      gross: numOrNull(row.gross),
      totalExpenses: numOrNull(row.total_adjusted_expenses),
      pnl: numOrNull(row.pnl),
      marginPct: numOrNull(row.margin_pct),
      totalMiles: numOrNull(row.total_miles),
      rpm: numOrNull(row.rpm),
      avgGrossPerDriver: numOrNull(row.avg_gross_per_driver),
      avgExpensesPerDriver: numOrNull(row.avg_expenses_per_driver),
      avgProfitPerDriver: numOrNull(row.avg_profit_per_driver),
    }))
    .sort((a, b) => byDesc(a.avgProfitPerDriver, b.avgProfitPerDriver));
}
