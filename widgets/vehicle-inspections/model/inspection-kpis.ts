import type { VehicleInspectionSummaryRow } from "@/shared/api/generated/models";
import type { StatTrendCardProps } from "@/shared/ui";

/** Cost, this month, passed, failed, overdue — always all five (Figma 1795:128461). */
export type InspectionKpiCards = [
  StatTrendCardProps,
  StatTrendCardProps,
  StatTrendCardProps,
  StatTrendCardProps,
  StatTrendCardProps,
];

/** "1,340" — the figure without its currency symbol, which the card fades itself. */
const formatAmount = (value: number): string =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);

/**
 * Nullable decimal string → number — the endpoint sends its decimals
 * (`inspection_cost`, `pass_rate_pct`) as strings; `null` survives the parse.
 */
const parseDecimalOrNull = (value: string | null | undefined): number | null => {
  if (value == null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

/**
 * The five-card strip atop the truck's Inspections tab (Figma 1795:128461),
 * mapped from the backend's current-month aggregate
 * (`GET /analytics/vehicle-inspection-summary`) — every figure, the
 * "vs last month" base (`prev_period_count`) and the pass rate included, so
 * nothing is recomputed from the table's rows.
 *
 * A missing summary reads as zeros — the same face a truck with no
 * inspections showed when the strip summed an empty list. Only the pass rate
 * keeps its null apart: no verdict is not a 0% rate.
 */
export const buildInspectionKpis = (
  summary: VehicleInspectionSummaryRow | null,
): InspectionKpiCards => {
  const thisMonthCount = summary?.this_period_count ?? 0;
  const monthDelta = thisMonthCount - (summary?.prev_period_count ?? 0);

  const failed = summary?.failed ?? 0;
  const passRate = parseDecimalOrNull(summary?.pass_rate_pct);

  const overdue = summary?.overdue ?? 0;

  return [
    {
      label: "Inspection cost",
      valuePrefix: "$",
      value: formatAmount(parseDecimalOrNull(summary?.inspection_cost) ?? 0),
      trend: { label: "This month", direction: "none", tone: "muted" },
    },
    {
      label: "This Month",
      value: String(thisMonthCount),
      trend: {
        label: `${monthDelta >= 0 ? "+" : ""}${monthDelta} vs last month`,
        direction: monthDelta === 0 ? "none" : monthDelta > 0 ? "up" : "down",
        tone: monthDelta < 0 ? "negative" : monthDelta > 0 ? "positive" : "muted",
      },
    },
    {
      label: "Passed",
      value: String(summary?.passed ?? 0),
      trend: {
        label: passRate === null ? "No verdict yet" : `${Math.round(passRate)}%`,
        direction: "none",
        tone: passRate === null ? "muted" : "positive",
      },
    },
    {
      label: "Failed",
      value: String(failed),
      trend: {
        label: failed > 0 ? "Needs review" : "None failed",
        direction: "none",
        tone: failed > 0 ? "negative" : "muted",
      },
    },
    {
      label: "Overdue",
      value: String(overdue),
      trend: {
        label: overdue > 0 ? "Inspection overdue" : "Nothing overdue",
        direction: "none",
        tone: overdue > 0 ? "negative" : "muted",
      },
    },
  ];
};
