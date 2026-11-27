"use client";

import { Skeleton } from "@/shared/ui/components/skeleton";
import { cn } from "@/shared/lib/cn";
import { formatMoney } from "@/shared/lib/format";
import { useCompanyPnlSummaryQuery } from "../../hooks/use-overview-pnl";
import type { AnalyticsPeriod } from "../../model/types";
import { formatCentsPerMile } from "./pnl-format";
import { ReportErrorFallback } from "../report-error-fallback";

interface StripCell {
  label: string;
  value: string;
  /** Painted `text-accent-green` — profit/mile when it is positive. */
  positive?: boolean;
}

/**
 * One quiet band of per-mile / per-truck rates under the hero. Fuel and
 * maintenance stay in ¢/mi — the backend contract, not a formatting bug;
 * null = "not measured" renders as "—" (BAC-331).
 */
export function UnitEconomicsStrip({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useCompanyPnlSummaryQuery(period);

  if (isPending) {
    return <Skeleton className="h-[62px] w-full rounded-xl" />;
  }
  // The band used to vanish on a failed request; say so instead.
  if (isError && !data) {
    return <ReportErrorFallback error={error} onRetry={() => void refetch()} />;
  }
  if (!data) return null;

  const cells: StripCell[] = [
    { label: "RPM", value: formatMoney(data.rpm) },
    { label: "Cost / mile", value: formatMoney(data.costPerMile) },
    {
      label: "Profit / mile",
      value: formatMoney(data.profitPerMile),
      positive: data.profitPerMile !== null && data.profitPerMile > 0,
    },
    { label: "Fuel", value: formatCentsPerMile(data.fuelExpenseCpm) },
    { label: "Maintenance", value: formatCentsPerMile(data.maintenanceExpenseCpm) },
    { label: "Revenue / truck", value: formatMoney(data.revenuePerTruck) },
    { label: "Profit / truck", value: formatMoney(data.profitPerTruck) },
  ];

  return (
    <div className="grid grid-cols-7 divide-x divide-line rounded-xl border border-line bg-surface-card">
      {cells.map((cell) => (
        <div key={cell.label} className="flex flex-col gap-0.5 px-4 py-3">
          <span className="truncate text-xs text-label-tertiary">{cell.label}</span>
          <span
            className={cn(
              "text-base font-semibold tabular-nums",
              cell.positive ? "text-accent-green" : "text-label",
            )}
          >
            {cell.value}
          </span>
        </div>
      ))}
    </div>
  );
}
