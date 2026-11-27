"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";

import { Skeleton } from "@/shared/ui/components/skeleton";
import { SummaryBreakdownCard, SummaryHeadlineCard } from "@/shared/ui";

import { useInfiniteDriverBalancesQuery } from "../hooks/use-driver-balances-query";
import { useDriverDirectory } from "../hooks/use-ap-drivers";
import { formatApMoney } from "../lib/formatters";
import { DriverBalancesTable } from "./driver-balances-table";
import { DriverBalanceDetailModal } from "./driver-balance-detail-modal";

export interface DriverBalancesByDriverViewProps {
  driverUuid: string;
  onBack: () => void;
}

/**
 * Per-driver balances view (Figma 798:24421): a 54px back-header with the
 * driver's name, the aggregate position cards (receivable / payable / net),
 * and the driver's individual balances below. Totals are summed from the same
 * balances shown in the table, so the header always matches the list.
 */
export function DriverBalancesByDriverView({
  driverUuid,
  onBack,
}: DriverBalancesByDriverViewProps) {
  const [selectedUuid, setSelectedUuid] = useState<string | null>(null);

  // All statuses so the header reflects the driver's full position, independent
  // of the table's own status filter below.
  const { rows, isLoading, isError, hasNext, fetchNextPage, isFetchingNextPage } =
    useInfiniteDriverBalancesQuery({ driverUuid, status: null });

  // The header sums every balance client-side, so pull all pages (a driver's
  // balance count is small in practice) — otherwise the totals would reflect
  // only the first page. `isError` breaks the loop when a page fetch fails,
  // otherwise the effect would re-fire fetchNextPage forever against a dead
  // backend (hasNextPage stays true after a failed fetch).
  useEffect(() => {
    if (hasNext && !isFetchingNextPage && !isError) void fetchNextPage();
  }, [hasNext, isFetchingNextPage, isError, fetchNextPage]);

  // Cards wait for the FULL set — otherwise the totals visibly count up while
  // pages stream in and read as final too early.
  const loading = (isLoading || Boolean(hasNext)) && !isError;

  // Zero-balance drivers have no rows to take the name from — the directory
  // (uuid → display name) fills the gap.
  const { byUuid: driverNamesByUuid } = useDriverDirectory();

  // Classify by the SIGN of `balance` (positive = receivable / driver owes,
  // negative = payable / company owes), matching how the backend's
  // `/driver-balances/drivers` + `/summary` aggregates are computed.
  const { driverName, receivable, payable, net } = useMemo(() => {
    let recv = 0;
    let pay = 0;
    for (const b of rows) {
      const amount = Number(b.balance) || 0;
      if (amount > 0) recv += amount;
      else if (amount < 0) pay += -amount;
    }
    return {
      driverName: rows[0]?.driver?.full_name ?? driverNamesByUuid.get(driverUuid) ?? "",
      receivable: recv,
      payable: pay,
      net: recv - pay,
    };
  }, [rows, driverNamesByUuid, driverUuid]);

  return (
    // Full-bleed shell matching the balances landing: cancel the tenant padding,
    // 54px title bar carries the back arrow + driver name.
    <div className="-mx-4 -mt-4 flex h-[calc(100vh-7.5rem)] min-h-0 flex-col md:-mx-6 lg:-mx-8 lg:-mt-6 lg:h-[calc(100vh-7rem)]">
      <div className="flex h-[54px] shrink-0 items-center border-b border-line px-4">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to driver balances"
          className="-ml-1 flex size-8 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-surface-secondary"
        >
          <ArrowLeft className="size-6 text-label" aria-hidden />
        </button>
        {loading ? (
          <Skeleton className="ml-1 h-6 w-48" />
        ) : (
          <span className="ml-1 text-xl/8 font-medium text-label">
            {driverName || "Driver balances"}
          </span>
        )}
      </div>

      <div className="flex shrink-0 flex-wrap gap-2 border-b border-line px-4 py-3">
        {loading ? (
          <>
            <Skeleton className="h-[72px] w-[280px] rounded-xl" />
            <Skeleton className="h-[72px] w-[200px] rounded-xl" />
          </>
        ) : (
          <>
            <SummaryBreakdownCard
              className="min-h-[72px] content-center gap-y-1"
              labelClassName="min-w-[160px]"
              valueClassName="w-[80px]"
              rows={[
                { label: "Receivable (driver owes):", value: formatApMoney(String(receivable)) },
                { label: "Payable (company owes):", value: formatApMoney(String(payable)) },
              ]}
            />
            <SummaryHeadlineCard
              size="md"
              className="min-h-[72px]"
              label="Net position"
              value={formatApMoney(String(net))}
            />
          </>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4">
        <DriverBalancesTable
          driverUuid={driverUuid}
          driverName={driverName || undefined}
          onOpenBalance={setSelectedUuid}
        />
      </div>

      <DriverBalanceDetailModal
        balanceUuid={selectedUuid}
        open={Boolean(selectedUuid)}
        onOpenChange={(open) => !open && setSelectedUuid(null)}
      />
    </div>
  );
}

export default React.memo(DriverBalancesByDriverView);
