"use client";

import { usePathname } from "next/navigation";
import { useCallback, useState } from "react";

import {
  DriverBalanceDetailModal,
  DriverBalancesTable,
  RunSettlementsTable,
  type DriverPayrollLineRow,
} from "@/features/accounting/ap";
import { RecurringChargesTable } from "@/features/accounting/recurring-charges";
import { formatDriverUserName, useDriverDetailQuery } from "@/features/drivers";
import { appRelativePathname, useScopedHref } from "@/shared/tenancy";
import { useScopedRouter } from "@/shared/ui";
import { DetailPageSection } from "@/shared/ui/detail";

export type DriverAccountingTabProps = {
  driverUuid: string;
};

/**
 * Accounting tab of the driver detail page (Figma 1425:105805): the driver's
 * balances, settlements and recurring charges, stacked as three titled sections.
 *
 * Each table reuses the one already built for its own domain rather than a
 * driver-local copy — they only get scoped to this driver and stripped of their
 * toolbars, since the design shows a bare title over a bare table: no search,
 * no filters, no create button. Row-level actions stay. Each still reads filter
 * rules from the URL, so each gets its own param key — a stale `?filters=`
 * carried onto this route must not silently narrow all three at once.
 */
export function DriverAccountingTab({ driverUuid }: DriverAccountingTabProps) {
  const router = useScopedRouter();
  const pathname = usePathname();
  const scopedHref = useScopedHref();

  // Already in cache — the page fetched this driver to render its header.
  const { data: driver } = useDriverDetailQuery(driverUuid);
  const driverName = driver ? formatDriverUserName(driver.user) || undefined : undefined;

  // A balance opens in a dialog over the tab — the same detail the balances page
  // shows, not a route away from the driver.
  const [selectedBalanceUuid, setSelectedBalanceUuid] = useState<string | null>(null);

  // A settlement's detail route is nested under its run; `returnTo` sends its
  // back button here rather than to the run it belongs to. It is followed as
  // given, so it is built as a full scoped href — company selection included.
  const openSettlement = useCallback(
    (row: DriverPayrollLineRow) => {
      const query = new URLSearchParams({
        returnTo: scopedHref(`${appRelativePathname(pathname)}?tab=accounting`),
        backLabel: "Back to driver",
      });
      router.push(
        `/accounting/accounts-payable/runs/${row.run_uuid}/settlements/${row.uuid}?${query.toString()}`,
      );
    },
    [pathname, router, scopedHref],
  );

  return (
    // Fill the tab and split it into equal thirds, so the three tables share the
    // height on any screen and each scrolls within its own section rather than
    // the page scrolling as one. 4px gaps of page background between the white
    // sections — the band under the page's tab strip (Figma 1425:105805).
    <div className="flex min-h-0 flex-1 flex-col gap-1 bg-surface-secondary">
      <DetailPageSection title="Driver balance" className="min-h-0 flex-1">
        <DriverBalancesTable
          driverUuid={driverUuid}
          driverName={driverName}
          hideToolbar
          filtersParamKey="balance_filters"
          onOpenBalance={setSelectedBalanceUuid}
        />
      </DetailPageSection>

      <DetailPageSection title="Settlements" className="min-h-0 flex-1">
        <RunSettlementsTable
          driverUuid={driverUuid}
          hideToolbar
          fillHeight
          filtersParamKey="settlement_filters"
          onOpenSettlement={openSettlement}
        />
      </DetailPageSection>

      <DetailPageSection title="Charges" className="min-h-0 flex-1">
        <RecurringChargesTable
          driverUuid={driverUuid}
          hideToolbar
          filtersParamKey="charge_filters"
        />
      </DetailPageSection>

      <DriverBalanceDetailModal
        balanceUuid={selectedBalanceUuid}
        open={Boolean(selectedBalanceUuid)}
        onOpenChange={(open) => !open && setSelectedBalanceUuid(null)}
      />
    </div>
  );
}
