"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";

import { Skeleton } from "@/shared/ui/components/skeleton";
import { SummaryBreakdownCard, SummaryHeadlineCard } from "@/shared/ui";
import { useVendorDirectory } from "@/entities/vendor";

import { useInfiniteDriverBalancesQuery } from "../hooks/use-driver-balances-query";
import { formatApMoney } from "../lib/formatters";
import { DriverBalancesTable } from "./driver-balances-table";
import { DriverBalanceDetailModal } from "./driver-balance-detail-modal";

export interface VendorBalancesByVendorViewProps {
  vendorUuid: string;
  onBack: () => void;
}

/**
 * Per-vendor balances view — the vendor twin of `DriverBalancesByDriverView`:
 * a 54px back-header with the vendor's name, the aggregate position cards
 * (receivable / payable / net), and the vendor's individual balances below.
 * Totals are summed from the same balances shown in the table, so the header
 * always matches the list. `DriverBalancesTable`/`useInfiniteDriverBalancesQuery`
 * already accept `vendorUuid` — this view is what was missing to reach them.
 */
export function VendorBalancesByVendorView({
  vendorUuid,
  onBack,
}: VendorBalancesByVendorViewProps) {
  const [selectedUuid, setSelectedUuid] = useState<string | null>(null);

  // All statuses so the header reflects the vendor's full position, independent
  // of the table's own status filter below.
  const { rows, isLoading, isError, hasNext, fetchNextPage, isFetchingNextPage } =
    useInfiniteDriverBalancesQuery({ vendorUuid, status: null });

  // The header sums every balance client-side, so pull all pages (a vendor's
  // balance count is small in practice) — otherwise the totals would reflect
  // only the first page. `isError` breaks the loop when a page fetch fails.
  useEffect(() => {
    if (hasNext && !isFetchingNextPage && !isError) void fetchNextPage();
  }, [hasNext, isFetchingNextPage, isError, fetchNextPage]);

  // Cards wait for the FULL set — otherwise the totals visibly count up while
  // pages stream in and read as final too early.
  const loading = (isLoading || Boolean(hasNext)) && !isError;

  // Zero-balance vendors have no rows to take the name from — the directory
  // (uuid → display name) fills the gap.
  const { rows: vendorDirectory } = useVendorDirectory();
  const vendorNamesByUuid = useMemo(
    () => new Map(vendorDirectory.map((v) => [v.id, v.name])),
    [vendorDirectory],
  );

  // Classify by the SIGN of `balance` (positive = receivable / vendor owes,
  // negative = payable / company owes), matching how the backend's
  // `/balances/vendors` + `/summary` aggregates are computed.
  const { vendorName, receivable, payable, net } = useMemo(() => {
    let recv = 0;
    let pay = 0;
    for (const b of rows) {
      const amount = Number(b.balance) || 0;
      if (amount > 0) recv += amount;
      else if (amount < 0) pay += -amount;
    }
    return {
      vendorName: rows[0]?.vendor?.name ?? vendorNamesByUuid.get(vendorUuid) ?? "",
      receivable: recv,
      payable: pay,
      net: recv - pay,
    };
  }, [rows, vendorNamesByUuid, vendorUuid]);

  return (
    // Full-bleed shell matching the balances landing: cancel the tenant padding,
    // 54px title bar carries the back arrow + vendor name.
    <div className="-mx-4 -mt-4 flex h-[calc(100vh-7.5rem)] min-h-0 flex-col md:-mx-6 lg:-mx-8 lg:-mt-6 lg:h-[calc(100vh-7rem)]">
      <div className="flex h-[54px] shrink-0 items-center border-b border-line px-4">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to vendor balances"
          className="-ml-1 flex size-8 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-surface-secondary"
        >
          <ArrowLeft className="size-6 text-label" aria-hidden />
        </button>
        {loading ? (
          <Skeleton className="ml-1 h-6 w-48" />
        ) : (
          <span className="ml-1 text-xl/8 font-medium text-label">
            {vendorName || "Vendor balances"}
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
                { label: "Receivable (vendor owes):", value: formatApMoney(String(receivable)) },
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
          vendorUuid={vendorUuid}
          vendorName={vendorName || undefined}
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

export default React.memo(VendorBalancesByVendorView);
