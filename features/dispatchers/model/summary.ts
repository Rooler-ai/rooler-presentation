import type { DispatcherSummaryRead } from "@/shared/api/generated/models";

/** The KPI strip's figures as numbers; `null` = the backend has no figure (not zero). */
export interface DispatcherGrossSummary {
  totalGross: number | null;
  totalMiles: number | null;
  /** Revenue per mile — the strip's "ARP"; null when miles = 0. */
  rpm: number | null;
  /** Drivers CURRENTLY assigned to the dispatcher (the backend's decision, BAC-429), not who ran a load. */
  driverCount: number | null;
  /** Distinct trucks on the dispatcher's board rows in the range — the per-truck divisor. */
  truckCount: number | null;
  /** Gross ÷ trucks ÷ weeks (days ÷ 7); null when there are no trucks. */
  avgWeeklyPerTruck: number | null;
  /** Net ÷ trucks ÷ weeks, net = gross − driver pay; null without trucks or a payroll line. */
  avgNetPerTruck: number | null;
}

export const EMPTY_GROSS_SUMMARY: DispatcherGrossSummary = {
  totalGross: null,
  totalMiles: null,
  rpm: null,
  driverCount: null,
  truckCount: null,
  avgWeeklyPerTruck: null,
  avgNetPerTruck: null,
};

/** A decimal string from the API ("1234.50") as a number; null / blank / unreadable → null. */
export const decimal = (value: string | null | undefined): number | null => {
  if (value == null || value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

/** `GET /dispatchers/{uuid}/summary` → the strip's figures (BAC-429 item 1). */
export function toGrossSummary(read: DispatcherSummaryRead): DispatcherGrossSummary {
  return {
    totalGross: decimal(read.total_gross),
    totalMiles: decimal(read.total_miles),
    rpm: decimal(read.rpm),
    driverCount: read.driver_count,
    truckCount: read.truck_count,
    avgWeeklyPerTruck: decimal(read.avg_weekly_gross_per_truck),
    avgNetPerTruck: decimal(read.avg_net_per_truck),
  };
}
