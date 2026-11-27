/**
 * Customers & Factoring slice of the Receivables tab (BAC-331 §6): typed
 * fetch + Row→DTO mapping for customer revenue concentration and factoring
 * economics. Same conventions as `api-adapter.ts` — GET
 * `?start_date=&end_date=` query params; money arrives as decimal strings
 * and is parsed here.
 *
 * Null discipline: money SUMS default to 0 (an absent amount is a zero
 * amount); percentages and averages stay `null` — "not measured" renders as
 * "—", never as a fake 0.
 */

import {
  analyticsCustomerRevenueShareEndpoint,
  analyticsFactoringReserveBalanceEndpoint,
  analyticsFactoringSummaryByBrokerEndpoint,
} from "@/shared/api/generated/analytics/analytics";

import type { AnalyticsRangeParams } from "../model/types";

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

export interface CustomerRevenueShare {
  customerId: string;
  name: string;
  revenue: number;
  loads: number;
  /** Backend-computed share of period revenue, %; null = not provided. */
  sharePct: number | null;
  /** Average rate per load; an average, so null stays null. */
  avgRate: number | null;
}

export interface FactoringReserveTotals {
  fundedInvoices: number;
  reserveHeld: number;
  releasedInvoices: number;
  reserveReleased: number;
  /** Held minus released — what the factor is still sitting on. */
  netReserve: number;
}

export interface FactoringBrokerSummary {
  brokerId: string;
  name: string;
  invoices: number;
  invoicedAmount: number;
  advanceAmount: number;
  factoringFee: number;
  reserveAmount: number;
  reserveOutstanding: number;
  /** Fee as % of invoiced — the "is it worth it" number; null = not provided. */
  effectiveFeePct: number | null;
}

/** Revenue concentration by customer, largest first. */
export async function getCustomerRevenueShare(
  params: AnalyticsRangeParams,
): Promise<CustomerRevenueShare[]> {
  const rows = await analyticsCustomerRevenueShareEndpoint(toFilters(params));
  return rows
    .map((row, index) => ({
      // Names alone are not unique (the backend keys rows by name only) —
      // always suffix the index so React keys can't collide.
      customerId: `${row.broker_name || "customer"}-${index}`,
      name: row.broker_name || "—",
      revenue: num(row.revenue) ?? 0,
      loads: row.loads ?? 0,
      sharePct: num(row.share_pct),
      avgRate: num(row.avg_rate),
    }))
    .sort((a, b) => b.revenue - a.revenue);
}

/**
 * Reserve held vs released over the period. The endpoint returns one row per
 * sub-period — the cards want period totals, so the rows fold into one sum.
 * `null` = the backend saw no factoring activity at all → empty state.
 */
export async function getFactoringReserveTotals(
  params: AnalyticsRangeParams,
): Promise<FactoringReserveTotals | null> {
  const rows = await analyticsFactoringReserveBalanceEndpoint(toFilters(params));
  if (!rows.length) return null;
  return rows.reduce<FactoringReserveTotals>(
    (acc, row) => ({
      fundedInvoices: acc.fundedInvoices + (row.funded_count ?? 0),
      reserveHeld: acc.reserveHeld + (num(row.reserve_held) ?? 0),
      releasedInvoices: acc.releasedInvoices + (row.released_count ?? 0),
      reserveReleased: acc.reserveReleased + (num(row.reserve_released) ?? 0),
      netReserve: acc.netReserve + (num(row.net_reserve) ?? 0),
    }),
    {
      fundedInvoices: 0,
      reserveHeld: 0,
      releasedInvoices: 0,
      reserveReleased: 0,
      netReserve: 0,
    },
  );
}

/** Factoring economics per customer, biggest invoiced volume first. */
export async function getFactoringSummaryByBroker(
  params: AnalyticsRangeParams,
): Promise<FactoringBrokerSummary[]> {
  const rows = await analyticsFactoringSummaryByBrokerEndpoint(toFilters(params));
  return rows
    .map((row, index) => ({
      // Same non-unique-name rule as `customerId` above.
      brokerId: `${row.broker_name || "broker"}-${index}`,
      name: row.broker_name || "—",
      invoices: row.invoices ?? 0,
      invoicedAmount: num(row.invoiced_amount) ?? 0,
      advanceAmount: num(row.advance_amount) ?? 0,
      factoringFee: num(row.factoring_fee) ?? 0,
      reserveAmount: num(row.reserve_amount) ?? 0,
      reserveOutstanding: num(row.reserve_outstanding) ?? 0,
      effectiveFeePct: num(row.effective_fee_pct),
    }))
    .sort((a, b) => b.invoicedAmount - a.invoicedAmount);
}
