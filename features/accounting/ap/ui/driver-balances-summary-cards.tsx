"use client";

import { Skeleton } from "@/shared/ui/components/skeleton";
import { SummaryBreakdownCard, SummaryHeadlineCard } from "@/shared/ui";
import type { BalanceStatus } from "@/shared/api/generated/models";

import { useDriverBalancesSummaryQuery } from "../hooks/use-driver-balances-query";
import { formatApMoney } from "../lib/formatters";

export interface DriverBalancesSummaryCardsProps {
  /** Status scope for the roll-up; `null` = all statuses. */
  status: BalanceStatus | null;
}

/**
 * Company-wide summary strip (Figma 798:24809): counts + receivable/payable
 * breakdown cards and the Net position headline, over `GET /driver-balances/summary`.
 *
 * `BalanceRollup` has no holder filter — it totals every balance, driver- and
 * vendor-held alike, with no way to split them. So this reads as company-wide
 * regardless of which tab is open, even though it's rendered separately in
 * each tab's content (below the tab strip, matching each tab's own layout).
 */
export function DriverBalancesSummaryCards({ status }: DriverBalancesSummaryCardsProps) {
  const { data, isLoading } = useDriverBalancesSummaryQuery({ status });

  if (isLoading) {
    // Mirror the real card widths (money breakdown / net headline) so the
    // strip doesn't jump when data lands; wraps the same way on mobile.
    return (
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-[72px] w-[230px] rounded-xl" />
        <Skeleton className="h-[72px] w-[200px] rounded-xl" />
      </div>
    );
  }
  if (!data) return null;

  return (
    <div className="flex flex-wrap gap-2">
      <SummaryBreakdownCard
        className="min-h-[72px] content-center gap-y-1"
        rows={[
          { label: "Receivable:", value: formatApMoney(data.receivable) },
          { label: "Payable:", value: formatApMoney(data.payable) },
        ]}
      />
      <SummaryHeadlineCard
        size="md"
        className="min-h-[72px] w-[205px]"
        label="Net position"
        value={formatApMoney(data.net_position)}
      />
    </div>
  );
}
