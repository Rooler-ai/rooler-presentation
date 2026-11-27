import type { PayrollRunTotals } from "@/shared/api/generated/models";

import { formatApMiles, formatApMoney } from "../lib/formatters";
import { SummaryBreakdownCard, SummaryHeadlineCard } from "@/shared/ui";

/**
 * Run-level summary strip (Figma qACvR0s9rEd08qvY9jio0m, node 736:16421): three
 * grouped breakdown cards followed by the two headline figures (Load pay, Net).
 */
export interface PayrollRunSummaryCardsProps {
  totals: PayrollRunTotals;
}

export function PayrollRunSummaryCards({ totals }: PayrollRunSummaryCardsProps) {
  return (
    <div className="flex flex-wrap items-start gap-2">
      <SummaryBreakdownCard
        rows={[
          { label: "Trips:", value: String(totals.trips_count) },
          { label: "Drivers:", value: String(totals.settlements_count) },
          { label: "Miles:", value: formatApMiles(totals.total_miles) },
        ]}
      />
      <SummaryBreakdownCard
        rows={[
          { label: "Accessories:", value: formatApMoney(totals.accessories) },
          // Reimbursements and bonuses were category-derived aggregates; with
          // categories gone the backend folds them into `other_pays`.
          { label: "Other earnings:", value: formatApMoney(totals.other_pays) },
          { label: "Deductions:", value: formatApMoney(totals.total_deductions) },
        ]}
      />
      <SummaryBreakdownCard
        rows={[
          { label: "Gross:", value: formatApMoney(totals.gross) },
          { label: "Settled:", value: String(totals.settlements_by_status.settled ?? 0) },
          { label: "Unsettled:", value: String(totals.settlements_by_status.unsettled ?? 0) },
        ]}
      />
      {/* The drivers' pay from trips. `load_pay` is what the loads bill. */}
      <SummaryHeadlineCard label="Load pay" value={formatApMoney(totals.total_trip_gross)} />
      <SummaryHeadlineCard label="Net" value={formatApMoney(totals.net)} />
    </div>
  );
}
