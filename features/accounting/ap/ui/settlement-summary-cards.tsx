import type { DriverPayrollLineTotals } from "@/shared/api/generated/models";

import { formatApMiles, formatApMoney } from "../lib/formatters";
import { SummaryBreakdownCard, SummaryHeadlineCard } from "@/shared/ui";

/**
 * Settlement summary strip (Figma qACvR0s9rEd08qvY9jio0m, node 736:15330): the
 * settlement's identity + earnings breakdown, closing on the Payout figure.
 */
export interface SettlementSummaryCardsProps {
  totals: DriverPayrollLineTotals;
  statementNumber: string | null | undefined;
  payrollRunNumber: string | null | undefined;
}

export function SettlementSummaryCards({
  totals,
  statementNumber,
  payrollRunNumber,
}: SettlementSummaryCardsProps) {
  // "Total Miles / RPM" pairs the mileage (no unit suffix) with the rate per mile.
  const milesRpm = `${formatApMiles(totals.total_miles).replace(/\smi$/, "")} / ${formatApMoney(totals.rpm)}`;

  return (
    <div className="flex flex-wrap items-start gap-2">
      <SummaryBreakdownCard
        labelClassName="min-w-[120px]"
        rows={[
          { label: "ID:", value: statementNumber ?? "—" },
          { label: "Payroll run:", value: payrollRunNumber ?? "—" },
          { label: "Trips:", value: String(totals.trips_count) },
        ]}
      />
      <SummaryBreakdownCard
        labelClassName="min-w-[120px]"
        rows={[
          { label: "Total Miles / RPM", value: milesRpm },
          { label: "Other pays:", value: formatApMoney(totals.other_pays) },
          { label: "Deductions:", value: formatApMoney(totals.total_deductions) },
        ]}
      />
      <SummaryBreakdownCard
        rows={[
          { label: "Gross:", value: formatApMoney(totals.gross) },
          { label: "Accessories:", value: formatApMoney(totals.accessories) },
          // The driver's pay from trips. `load_pay` is what the loads bill.
          { label: "Load pay:", value: formatApMoney(totals.total_trip_gross) },
        ]}
      />
      <SummaryHeadlineCard label="Payout" value={formatApMoney(totals.net)} />
    </div>
  );
}
