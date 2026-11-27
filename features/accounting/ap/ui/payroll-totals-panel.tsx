import type { PayrollRunTotals } from "@/shared/api/generated/models";

import { formatApMiles, formatApMoney } from "../lib/formatters";

/**
 * Common earnings/deductions breakdown shared by `PayrollRunTotals` and
 * `DriverPayrollLineTotals` — both structurally satisfy this subset, so the same
 * panel renders a whole run or a single settlement.
 */
export type PayrollBreakdown = Pick<
  PayrollRunTotals,
  | "trips_count"
  | "total_miles"
  | "total_trip_gross"
  | "accessories"
  | "other_pays"
  | "gross"
  | "total_deductions"
  | "net"
>;

interface MetricProps {
  label: string;
  value: string;
  emphasis?: "net" | "deduction" | "default";
}

const Metric = ({ label, value, emphasis = "default" }: MetricProps) => (
  <div className="flex flex-col gap-0.5 border-b border-r px-4 py-3">
    <span className="text-[10px] font-medium uppercase tracking-widest text-muted-foreground/70">
      {label}
    </span>
    <span
      className={
        emphasis === "net"
          ? "text-xl font-semibold tabular-nums"
          : emphasis === "deduction"
            ? "text-sm font-medium tabular-nums text-muted-foreground"
            : "text-sm font-medium tabular-nums"
      }
    >
      {value}
    </span>
  </div>
);

export function PayrollTotalsPanel({ totals }: { totals: PayrollBreakdown }) {
  return (
    <div className="overflow-hidden rounded-xl border bg-gradient-to-br from-sidebar/60 to-sidebar">
      <div className="-mb-px -mr-px grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
        <Metric label="Trips" value={String(totals.trips_count)} />
        <Metric label="Miles" value={formatApMiles(totals.total_miles)} />
        <Metric label="Load pay" value={formatApMoney(totals.total_trip_gross)} />
        <Metric label="Accessories" value={formatApMoney(totals.accessories)} />
        <Metric label="Other pays" value={formatApMoney(totals.other_pays)} />
        <Metric label="Gross" value={formatApMoney(totals.gross)} />
        <Metric
          label="Deductions"
          value={formatApMoney(totals.total_deductions)}
          emphasis="deduction"
        />
        <Metric label="Net" value={formatApMoney(totals.net)} emphasis="net" />
      </div>
    </div>
  );
}
