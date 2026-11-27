/**
 * Company P&L section of the Overview tab (BAC-331 §1): thin mappers from the
 * generated `*Row` shapes into clean DTOs.
 *
 * BAC-331 null rule: `null` means "not measured" and SURVIVES the mapping —
 * widgets render "—" for it. Only sums the FE computes itself (card totals,
 * per-period aggregates) coerce missing money to 0.
 */

import {
  analyticsCompanyOperatingPnlSummaryEndpoint,
  analyticsFleetTruckPnlEndpoint,
  analyticsTruckPeriodComparisonEndpoint,
  analyticsUnassignedCompanyChargesEndpoint,
  analyticsUnassignedExpensesEndpoint,
} from "@/shared/api/generated/analytics/analytics";
import type {
  CompanyOperatingPnlRow,
  FleetTruckPnlRow,
  TruckPeriodComparisonRow,
  UnassignedCompanyChargeRow,
  UnassignedExpenseRow,
} from "@/shared/api/generated/models";
import { AnalyticsTruckPeriodComparisonEndpointDateBasis } from "@/shared/api/generated/models";

import type { BreakdownCompany, ByCompany } from "../model/types";
import { mapByCompany } from "./by-company";

export interface PnlRangeFilters {
  /** ISO `yyyy-mm-dd`. */
  rangeStart: string;
  rangeEnd: string;
}

const toFilters = ({ rangeStart, rangeEnd }: PnlRangeFilters) => ({
  start_date: rangeStart,
  end_date: rangeEnd,
});

/**
 * Decimal-string (the GET rows serialize money as strings) or number → finite
 * number, or null — preserves the "no data" signal (never `?? 0`).
 */
const num = (value: string | number | null | undefined): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const str = (value: string | null | undefined): string | null => value ?? null;

// ---------------------------------------------------------------------------
// Company operating P&L summary (single aggregate row)
// ---------------------------------------------------------------------------

/** The operating P&L figures of one aggregate — the selection's, or one company's. */
export interface CompanyPnlFigures {
  // Headline
  totalRevenue: number | null;
  totalExpenses: number | null;
  net: number | null;
  marginPct: number | null;
  // Per mile — dollars…
  rpm: number | null;
  costPerMile: number | null;
  profitPerMile: number | null;
  // …and CENTS per mile (backend contract: cpm expense splits are ¢/mi).
  fuelExpenseCpm: number | null;
  maintenanceExpenseCpm: number | null;
  // Per unit
  revenuePerTruck: number | null;
  profitPerTruck: number | null;
  avgGrossPerActiveDriver: number | null;
  avgNetPerActiveDriver: number | null;
  // Fleet & activity
  miles: number | null;
  tripsQuantity: number | null;
  avgMpg: number | null;
  truckUtilizationPct: number | null;
  activeDrivers: number | null;
  totalDrivers: number | null;
  activeTrucks: number | null;
  totalTrucks: number | null;
  inActionTrucks: number | null;
  notUsedTrucks: number | null;
  // Expense breakdown
  driverSalaryExpense: number | null;
  fuelExpense: number | null;
  maintenanceTruckExpense: number | null;
  maintenanceTrailerExpense: number | null;
  tollExpense: number | null;
  factoringFee: number | null;
  recurringDeductions: number | null;
  reimbursements: number | null;
  fixedCosts: number | null;
  otherVariableCosts: number | null;
  companyCharges: number | null;
  otherDeposits: number | null;
}

/**
 * The selection's operating P&L; over several companies the figures are
 * their sum and `byCompany` holds each company's own (`null` under one).
 */
export interface CompanyPnlSummary extends CompanyPnlFigures {
  byCompany: ByCompany<CompanyPnlFigures>;
}

const mapFigures = (row: CompanyOperatingPnlRow): CompanyPnlFigures => ({
  totalRevenue: num(row.total_revenue),
  totalExpenses: num(row.total_adjusted_expenses),
  net: num(row.net),
  marginPct: num(row.margin_pct),
  rpm: num(row.rpm),
  costPerMile: num(row.cost_per_mile),
  profitPerMile: num(row.profit_per_mile),
  fuelExpenseCpm: num(row.fuel_expense_cpm),
  maintenanceExpenseCpm: num(row.maintenance_expense_cpm),
  revenuePerTruck: num(row.revenue_per_truck),
  profitPerTruck: num(row.profit_per_truck),
  avgGrossPerActiveDriver: num(row.avg_gross_per_active_driver),
  avgNetPerActiveDriver: num(row.avg_net_per_active_driver),
  miles: num(row.miles),
  tripsQuantity: num(row.trips_quantity),
  avgMpg: num(row.avg_mpg),
  truckUtilizationPct: num(row.truck_utilization_pct),
  activeDrivers: num(row.active_drivers),
  totalDrivers: num(row.total_drivers),
  activeTrucks: num(row.active_trucks),
  totalTrucks: num(row.total_trucks),
  inActionTrucks: num(row.in_action_trucks),
  notUsedTrucks: num(row.not_used_trucks),
  driverSalaryExpense: num(row.driver_salary_expense),
  fuelExpense: num(row.fuel_expense),
  maintenanceTruckExpense: num(row.maintenance_truck_expense),
  maintenanceTrailerExpense: num(row.maintenance_trailer_expense),
  tollExpense: num(row.toll_expense),
  factoringFee: num(row.factoring_fee),
  recurringDeductions: num(row.recurring_deductions),
  reimbursements: num(row.reimbursements),
  fixedCosts: num(row.fixed_costs),
  otherVariableCosts: num(row.other_variable_costs),
  companyCharges: num(row.company_charges),
  otherDeposits: num(row.other_deposits),
});

const mapSummary = (row: CompanyOperatingPnlRow): CompanyPnlSummary => ({
  ...mapFigures(row),
  byCompany: mapByCompany(row.by_company, (entry) => mapFigures(entry.summary)),
});

export async function getCompanyPnlSummary(filters: PnlRangeFilters): Promise<CompanyPnlSummary> {
  // The GET endpoint returns the single aggregate row directly (no more
  // one-row array to unwrap).
  const row = await analyticsCompanyOperatingPnlSummaryEndpoint(toFilters(filters));
  return mapSummary(row);
}

// ---------------------------------------------------------------------------
// Fleet truck P&L (one row per truck)
// ---------------------------------------------------------------------------

export interface TruckPnl {
  truckNumber: string;
  /** The truck's page (BAC-514); `null` for a number the fleet doesn't know. */
  truckUuid: string | null;
  status: string | null;
  trips: number | null;
  totalMiles: number | null;
  rpm: number | null;
  gross: number | null;
  fuelCost: number | null;
  tollCost: number | null;
  maintenanceCost: number | null;
  claimsCost: number | null;
  inspectionsCost: number | null;
  /**
   * FE-derived: the endpoint returns no explicit driver-pay article, so this
   * is `total_expenses` minus the itemized articles (fuel/tolls/maintenance/
   * claims/inspections) — driver pay dominates the remainder. `null` when the
   * truck has no measured expense total.
   */
  driverPay: number | null;
  totalExpenses: number | null;
  pnl: number | null;
  marginPct: number | null;
}

const deriveDriverPay = (row: FleetTruckPnlRow): number | null => {
  const total = num(row.total_expenses);
  if (total === null) return null;
  const itemized =
    (num(row.fuel_cost) ?? 0) +
    (num(row.toll_cost) ?? 0) +
    (num(row.maintenance_cost) ?? 0) +
    (num(row.claims_cost) ?? 0) +
    (num(row.inspections_cost) ?? 0);
  return total - itemized;
};

const mapTruckPnl = (row: FleetTruckPnlRow, index: number): TruckPnl => ({
  truckNumber: row.truck_number || `#${index + 1}`,
  truckUuid: row.truck_uuid ?? null,
  status: str(row.status),
  trips: num(row.trips),
  totalMiles: num(row.total_miles),
  rpm: num(row.rpm),
  gross: num(row.gross),
  fuelCost: num(row.fuel_cost),
  tollCost: num(row.toll_cost),
  maintenanceCost: num(row.maintenance_cost),
  claimsCost: num(row.claims_cost),
  inspectionsCost: num(row.inspections_cost),
  driverPay: deriveDriverPay(row),
  totalExpenses: num(row.total_expenses),
  pnl: num(row.pnl),
  marginPct: num(row.margin_pct),
});

/** Rows arrive unordered; the table wants most profitable first, no-P&L last. */
export async function getFleetTruckPnl(filters: PnlRangeFilters): Promise<TruckPnl[]> {
  const rows = await analyticsFleetTruckPnlEndpoint(toFilters(filters));
  return rows.map(mapTruckPnl).sort((a, b) => {
    if (a.pnl === null && b.pnl === null) return 0;
    if (a.pnl === null) return 1;
    if (b.pnl === null) return -1;
    return b.pnl - a.pnl;
  });
}

// ---------------------------------------------------------------------------
// Unassigned expenses / company charges (not tied to any truck)
// ---------------------------------------------------------------------------

export interface UnassignedExpense {
  /** The company the row is booked to — the per-company split of the card. */
  company: BreakdownCompany | null;
  source: string | null;
  occurredOn: string | null;
  amount: number | null;
  reference: string | null;
  detail: string | null;
  driverName: string | null;
}

export interface UnassignedCharge {
  /** The company the charge is booked to. */
  company: BreakdownCompany | null;
  occurredOn: string | null;
  amount: number | null;
  financialType: string | null;
  isRecurring: boolean;
  driverName: string | null;
  description: string | null;
}

/** `CompanySummary` → `BreakdownCompany`, tolerating a backend without the field. */
const companyOf = (company: { uuid: string; name: string } | null | undefined) =>
  company ? { uuid: company.uuid, name: company.name } : null;

const mapUnassignedExpense = (row: UnassignedExpenseRow): UnassignedExpense => ({
  company: companyOf(row.company),
  source: str(row.source),
  occurredOn: str(row.occurred_on),
  amount: num(row.amount),
  reference: str(row.reference),
  detail: str(row.detail),
  driverName: str(row.driver_name),
});

const mapUnassignedCharge = (row: UnassignedCompanyChargeRow): UnassignedCharge => ({
  company: companyOf(row.company),
  occurredOn: str(row.occurred_on),
  amount: num(row.amount),
  financialType: str(row.financial_type),
  isRecurring: row.is_recurring ?? false,
  driverName: str(row.driver_name),
  description: str(row.description),
});

export async function getUnassignedExpenses(
  filters: PnlRangeFilters,
): Promise<UnassignedExpense[]> {
  const rows = await analyticsUnassignedExpensesEndpoint(toFilters(filters));
  return rows.map(mapUnassignedExpense);
}

export async function getUnassignedCompanyCharges(
  filters: PnlRangeFilters,
): Promise<UnassignedCharge[]> {
  const rows = await analyticsUnassignedCompanyChargesEndpoint(toFilters(filters));
  return rows.map(mapUnassignedCharge);
}

// ---------------------------------------------------------------------------
// Truck comparison by pay period (period-bucketed, rows are period × truck)
// ---------------------------------------------------------------------------

export interface TruckComparisonPeriod {
  periodLabel: string;
  periodStart: string | null;
  periodEnd: string | null;
  /** false → the bucket is still accruing; excluded from FE-computed averages. */
  isComplete: boolean;
  /** false → no closed payroll period backs the bucket; comparison caveat. */
  isPayrollPeriod: boolean;
  truckCount: number;
  trips: number;
  totalMiles: number;
  grossRevenue: number;
  allExpenses: number;
  profit: number;
  /** FE-derived profit / gross; null when the period took no revenue. */
  marginPct: number | null;
}

export interface TruckPeriodComparison {
  periods: TruckComparisonPeriod[];
  /**
   * The range the backend ACTUALLY computed — it expands outward from the
   * requested dates to whole payroll periods (BAC-331: never caption the
   * card with the user-picked range).
   */
  effectiveStart: string | null;
  effectiveEnd: string | null;
  periodCount: number;
}

const groupComparisonRows = (rows: TruckPeriodComparisonRow[]): TruckComparisonPeriod[] => {
  const byPeriod = new Map<string, TruckComparisonPeriod>();
  for (const [index, row] of rows.entries()) {
    // Bucket by `period_start` — the natural unique key; the label is display
    // only, so several null-label periods must not fold into one bucket.
    const key = row.period_start ?? row.period_label ?? `period-${index}`;
    const bucket = byPeriod.get(key) ?? {
      periodLabel: row.period_label ?? "—",
      periodStart: str(row.period_start),
      periodEnd: str(row.period_end),
      isComplete: row.is_complete ?? true,
      isPayrollPeriod: row.is_payroll_period ?? true,
      truckCount: 0,
      trips: 0,
      totalMiles: 0,
      grossRevenue: 0,
      allExpenses: 0,
      profit: 0,
      marginPct: null,
    };
    bucket.truckCount += 1;
    bucket.trips += row.trips ?? 0;
    bucket.totalMiles += num(row.total_miles) ?? 0;
    bucket.grossRevenue += num(row.gross_revenue) ?? 0;
    bucket.allExpenses += num(row.all_expenses) ?? 0;
    bucket.profit += num(row.profit) ?? 0;
    // Flags should agree across a period's trucks; any "incomplete" wins.
    if (row.is_complete === false) bucket.isComplete = false;
    if (row.is_payroll_period === false) bucket.isPayrollPeriod = false;
    byPeriod.set(key, bucket);
  }
  return [...byPeriod.values()]
    .map((p) => ({
      ...p,
      marginPct: p.grossRevenue > 0 ? (p.profit / p.grossRevenue) * 100 : null,
    }))
    .sort((a, b) => (a.periodStart ?? a.periodLabel).localeCompare(b.periodStart ?? b.periodLabel));
};

export async function getTruckPeriodComparison(
  filters: PnlRangeFilters,
): Promise<TruckPeriodComparison> {
  const rows = await analyticsTruckPeriodComparisonEndpoint({
    ...toFilters(filters),
    date_basis: AnalyticsTruckPeriodComparisonEndpointDateBasis.pickup,
  });
  const periods = groupComparisonRows(rows);
  // effective_* is the same expanded range on every row; min/max keeps us
  // honest if the backend ever splits it per bucket.
  const starts = rows.map((r) => r.effective_start).filter((v): v is string => Boolean(v));
  const ends = rows.map((r) => r.effective_end).filter((v): v is string => Boolean(v));
  const counts = rows.map((r) => r.period_count).filter((v): v is number => typeof v === "number");
  return {
    periods,
    effectiveStart: starts.length ? starts.reduce((a, b) => (a < b ? a : b)) : null,
    effectiveEnd: ends.length ? ends.reduce((a, b) => (a > b ? a : b)) : null,
    periodCount: counts.length ? Math.max(...counts) : periods.length,
  };
}
