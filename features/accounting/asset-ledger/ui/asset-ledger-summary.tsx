import { formatMoney } from "@/shared/lib/format";
import { SummaryBreakdownCard, SummaryHeadlineCard } from "@/shared/ui";
import type { AssetTotals } from "@/shared/api/generated/models";

export interface AssetLedgerSummaryProps {
  totals: AssetTotals | undefined;
  isLoading: boolean;
}

/** Fleet-wide roll-up strip over the whole filtered set (not just the loaded page). */
export function AssetLedgerSummary({ totals, isLoading }: AssetLedgerSummaryProps) {
  if (isLoading || !totals) {
    return (
      <div className="flex flex-wrap gap-2">
        <div className="h-[72px] w-[180px] animate-pulse rounded-xl bg-surface-secondary" />
        <div className="h-[72px] w-[230px] animate-pulse rounded-xl bg-surface-secondary" />
        <div className="h-[72px] w-[180px] animate-pulse rounded-xl bg-surface-secondary" />
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      <SummaryBreakdownCard
        className="min-h-[72px] w-[180px] content-center gap-y-1"
        rows={[
          { label: "Assets:", value: String(totals.assets) },
          { label: "Financed:", value: String(totals.financed) },
        ]}
      />
      <SummaryBreakdownCard
        className="min-h-[72px] content-center gap-y-1"
        rows={[
          { label: "Monthly commitment:", value: formatMoney(totals.monthly_commitment) },
          { label: "Remaining:", value: formatMoney(totals.amount_remaining) },
          { label: "Overdue payments:", value: String(totals.overdue_payments) },
        ]}
      />
      <SummaryHeadlineCard
        size="md"
        className="min-h-[72px] w-[180px]"
        label="Direct cost"
        value={formatMoney(totals.direct_cost)}
      />
    </div>
  );
}
