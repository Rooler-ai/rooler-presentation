/**
 * Fleet tab data: `Row[]` from the typed analytics endpoints → clean DTOs.
 *
 * BAC-331 rule enforced here: telemetry (hours, utilization %, MPG, gallons)
 * arrives `null` when the truck has no Motive/Samsara feed — those stay
 * `null` so the UI renders "—", never a fabricated 0. Money arrives as
 * decimal JSON strings (house convention) and is parsed, folding to 0.
 */

import {
  analyticsFleetUtilizationByTruckEndpoint,
  analyticsMaintenanceCostByTruckEndpoint,
} from "@/shared/api/generated/analytics/analytics";

/** Decimal wire string → number; missing/non-numeric stays null ("not measured"). */
const numOrNull = (value: string | null | undefined): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

/** Decimal wire string → number, folding missing to 0 (money only). */
const num = (value: string | null | undefined): number => numOrNull(value) ?? 0;

/** ISO `yyyy-mm-dd` bounds of the selected period (from `getAnalyticsRange`). */
export interface FleetAnalyticsRange {
  rangeStart: string;
  rangeEnd: string;
}

export interface TruckUtilization {
  /** Stable row key — the truck number (required on the row). */
  truckId: string;
  /** The truck's page (BAC-514); `null` for a number the fleet doesn't know. */
  truckUuid: string | null;
  /** Display number, straight from the row. */
  truckNumber: string;
  /** Days of telematics coverage inside the period. */
  reportDays: number | null;
  drivingHours: number | null;
  idleHours: number | null;
  utilizationPct: number | null;
  totalMiles: number | null;
  avgMpg: number | null;
  totalGallons: number | null;
  idleGallons: number | null;
  fuelWastePct: number | null;
}

export interface TruckMaintenanceCost {
  truckId: string;
  /** The truck's page (BAC-514); `null` for a number the fleet doesn't know. */
  truckUuid: string | null;
  truckNumber: string;
  workOrders: number;
  approvedCount: number;
  totalCost: number;
  partsCost: number;
  laborCost: number;
  /** Average per work order — kept nullable so a missing value stays "—". */
  avgCost: number | null;
}

const toFilters = (range: FleetAnalyticsRange) => ({
  start_date: range.rangeStart,
  end_date: range.rangeEnd,
});

/** Telemetry utilization per truck, best-utilized first (no-telemetry rows sink). */
export async function getFleetUtilization(range: FleetAnalyticsRange): Promise<TruckUtilization[]> {
  const rows = await analyticsFleetUtilizationByTruckEndpoint(toFilters(range));
  return rows
    .map((row): TruckUtilization => ({
      truckId: row.truck_number,
      truckUuid: row.truck_uuid ?? null,
      truckNumber: row.truck_number,
      reportDays: row.report_days,
      drivingHours: numOrNull(row.driving_hours),
      idleHours: numOrNull(row.idle_hours),
      utilizationPct: numOrNull(row.utilization_pct),
      totalMiles: numOrNull(row.total_miles),
      avgMpg: numOrNull(row.avg_mpg),
      totalGallons: numOrNull(row.total_gallons),
      idleGallons: numOrNull(row.idle_gallons),
      fuelWastePct: numOrNull(row.fuel_waste_pct),
    }))
    .sort((a, b) => (b.utilizationPct ?? -1) - (a.utilizationPct ?? -1));
}

/** Maintenance spend per truck for the period, most expensive first. */
export async function getMaintenanceCostByTruck(
  range: FleetAnalyticsRange,
): Promise<TruckMaintenanceCost[]> {
  const rows = await analyticsMaintenanceCostByTruckEndpoint(toFilters(range));
  return rows
    .map((row): TruckMaintenanceCost => ({
      truckId: row.truck_number,
      truckUuid: row.truck_uuid ?? null,
      truckNumber: row.truck_number,
      workOrders: row.work_orders,
      approvedCount: row.approved_count,
      totalCost: num(row.total_cost),
      partsCost: num(row.parts_cost),
      laborCost: num(row.labor_cost),
      avgCost: numOrNull(row.avg_cost),
    }))
    .sort((a, b) => b.totalCost - a.totalCost);
}
