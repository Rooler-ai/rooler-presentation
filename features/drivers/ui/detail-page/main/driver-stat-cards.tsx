"use client";

import type { DriverOverviewRow } from "@/shared/api/generated/models";
import { StatTrendCard, StatTrendCardSkeleton, type StatTrendCardProps } from "@/shared/ui";

import { trendPct, useDriverDetailCardsQuery } from "../../../hooks/use-driver-analytics";

/**
 * "$340k"-style compact figure. Explicit minimumFractionDigits — without it,
 * compact notation pads whole numbers to the fraction limit on current ICU
 * builds ("$0.0").
 */
const fmtCompact = (value: number): string =>
  new Intl.NumberFormat("en-US", {
    notation: "compact",
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  }).format(value);

const fmtInt = (value: number): string => new Intl.NumberFormat("en-US").format(value);

/** "Up 3% vs last month" caption from the two month windows; muted when unknowable. */
const monthTrend = (
  current: number | null | undefined,
  previous: number | null | undefined,
): StatTrendCardProps["trend"] => {
  const pct = trendPct(current, previous);
  if (pct == null) {
    return { label: "No data for last month", direction: "none", tone: "muted" };
  }
  if (pct === 0) return { label: "Same as last month", direction: "none", tone: "muted" };
  return {
    label: `${pct > 0 ? "Up" : "Down"} ${Math.abs(pct)}% vs last month`,
    direction: pct > 0 ? "up" : "down",
    tone: pct > 0 ? "positive" : "negative",
  };
};

/** The row serializes money as decimal strings; missing window stays null. */
const parseAmount = (value: string | undefined): number | null =>
  value == null ? null : Number(value);

const expensesTotal = (row: DriverOverviewRow | null): number | null => {
  if (!row) return null;
  // Every cost column is a required decimal string on the row.
  return (
    Number(row.fuel_cost) +
    Number(row.toll_cost) +
    Number(row.work_order_cost) +
    Number(row.safety_cost) +
    Number(row.financing_cost)
  );
};

/**
 * "Total …" summary strip of the Main tab (Figma 1483:110176), on the
 * driver-detail-cards analytics endpoint (BAC-305): current calendar month,
 * captions vs the previous one.
 */
export function DriverStatCards({ driverUuid }: { driverUuid: string }) {
  const { data, isLoading } = useDriverDetailCardsQuery(driverUuid);
  const current = data?.current ?? null;
  const previous = data?.previous ?? null;

  const money = (value: number | null | undefined): { value: string; valuePrefix?: string } => ({
    valuePrefix: isLoading || value == null ? undefined : "$",
    value: isLoading ? "—" : value == null ? "--" : fmtCompact(value),
  });

  const currentExpenses = expensesTotal(current);
  const openBalance = parseAmount(current?.open_balance_total);

  const cards: StatTrendCardProps[] = [
    {
      label: "Total earnings",
      ...money(parseAmount(current?.total_revenue)),
      trend: monthTrend(parseAmount(current?.total_revenue), parseAmount(previous?.total_revenue)),
    },
    {
      label: "Net profit",
      ...money(parseAmount(current?.net)),
      trend: monthTrend(parseAmount(current?.net), parseAmount(previous?.net)),
    },
    {
      label: "Total expenses",
      ...money(currentExpenses),
      trend: monthTrend(currentExpenses, expensesTotal(previous)),
    },
    {
      label: "Total miles",
      value: isLoading ? "—" : current?.total_miles == null ? "--" : fmtInt(current.total_miles),
      valueUnit: current?.total_miles == null ? undefined : " mi",
      trend: monthTrend(current?.total_miles, previous?.total_miles),
    },
    {
      label: "Total Loads",
      value: isLoading ? "—" : current?.trips == null ? "--" : String(current.trips),
      trend: monthTrend(current?.trips, previous?.trips),
    },
    {
      // The driver's open balance — red while they owe the company.
      label: "Net position",
      ...money(openBalance),
      trend: monthTrend(openBalance, parseAmount(previous?.open_balance_total)),
      tone: openBalance != null && openBalance < 0 ? "negative" : "default",
    },
  ];

  return (
    // Sized by the column, not the viewport — the page's sidebar makes
    // viewport breakpoints lie about the available width.
    <div className="@container bg-surface p-3">
      <div className="grid grid-cols-2 gap-2 @2xl:grid-cols-3 @5xl:grid-cols-6">
        {cards.map((stat) =>
          isLoading ? (
            <StatTrendCardSkeleton key={stat.label} />
          ) : (
            <StatTrendCard key={stat.label} {...stat} />
          ),
        )}
      </div>
    </div>
  );
}
