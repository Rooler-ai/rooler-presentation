"use client";

import { useCallback } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import {
  DriverBalancesSummaryCards,
  DriversWithBalancesTable,
  VendorsWithBalancesTable,
} from "@/features/accounting/ap";
import { EmployeeBalancesTable } from "@/features/accounting/employee-balances";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopedRouter } from "@/shared/ui";
import { SectionRouteTabs } from "@/shared/ui/section-route-tabs";
import type { BalanceRead } from "@/shared/api/generated/models";

const TAB_PARAM = "tab";

// Driver and vendor balances are AP payroll's; employee balances are read
// with the employee-pay permission. A tab the viewer may not read is hidden.
const BALANCE_TABS = [
  { value: "driver", label: "Driver", permission: PERMISSIONS.AP_PAYROLL_READ },
  { value: "vendor", label: "Vendor", permission: PERMISSIONS.AP_PAYROLL_READ },
  { value: "employee", label: "Employee", permission: PERMISSIONS.EMPLOYEE_PAY_READ },
] as const;

type BalancesTabValue = (typeof BALANCE_TABS)[number]["value"];

/**
 * Balances shell (Figma 798:24809): page title + underline tabs, split by who
 * the balance belongs to.
 */
export function BalancesTabs() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useScopedRouter();

  const canReadPayroll = useCan(PERMISSIONS.AP_PAYROLL_READ);
  const canReadEmployeePay = useCan(PERMISSIONS.EMPLOYEE_PAY_READ);
  const visibleTabs = BALANCE_TABS.filter((tab) =>
    tab.permission === PERMISSIONS.EMPLOYEE_PAY_READ ? canReadEmployeePay : canReadPayroll,
  );

  // `?tab=` of a tab the viewer may not read falls back to the first one they may.
  const tabParam = searchParams.get(TAB_PARAM);
  const activeTab: BalancesTabValue | null =
    visibleTabs.find((tab) => tab.value === tabParam)?.value ?? visibleTabs[0]?.value ?? null;

  const buildHref = (tab: BalancesTabValue) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set(TAB_PARAM, tab);
    return `${pathname}?${params.toString()}`;
  };

  const tabs = visibleTabs.map((tab) => ({ href: buildHref(tab.value), label: tab.label }));

  const goToDriver = useCallback(
    (driverUuid: string) => {
      // Carry only `tab` — not the whole query string — so the driver page's
      // back button restores Driver vs Vendor without also round-tripping
      // params (like the old drill-in's `type=`) nothing here consumes.
      const from = `?${TAB_PARAM}=${activeTab}`;
      router.push(`/accounting/balances/driver/${driverUuid}?from=${encodeURIComponent(from)}`);
    },
    [router, activeTab],
  );

  // After creating from the Driver tab's landing, land on the driver's
  // redesigned page — the new balance is immediately visible in context there.
  const goToCreatedDriverBalance = useCallback(
    (balance: BalanceRead) => {
      if (!balance.driver) return;
      router.push(`/accounting/balances/driver/${balance.driver.uuid}`);
    },
    [router],
  );

  const goToVendor = useCallback(
    (vendorUuid: string) => {
      const from = `?${TAB_PARAM}=${activeTab}`;
      router.push(`/accounting/balances/vendor/${vendorUuid}?from=${encodeURIComponent(from)}`);
    },
    [router, activeTab],
  );

  const goToCreatedVendorBalance = useCallback(
    (balance: BalanceRead) => {
      if (!balance.vendor) return;
      router.push(`/accounting/balances/vendor/${balance.vendor.uuid}`);
    },
    [router],
  );

  const goToEmployeeBalance = useCallback(
    (balanceUuid: string) => {
      router.push(`/accounting/balances/employee/${balanceUuid}`);
    },
    [router],
  );

  return (
    // Full-bleed against the tenant shell padding, mirroring the AP tabs shell.
    <div className="-mx-4 -mt-4 flex h-[calc(100vh-7.5rem)] min-h-0 flex-col md:-mx-6 lg:-mx-8 lg:-mt-6 lg:h-[calc(100vh-7rem)]">
      <h1 className="shrink-0 px-4 py-[11px] text-xl/8 font-medium text-label">Balances</h1>

      <SectionRouteTabs
        className="px-4"
        aria-label="Balances"
        variant="underline"
        tabs={tabs}
        activeHref={activeTab ? buildHref(activeTab) : undefined}
      />

      {activeTab === "driver" ? (
        <>
          {/* Company-wide — same figures regardless of tab, since the rollup
              has no driver/vendor split. ALL-statuses scope (product decision,
              BAC-283): the request omits `status`. */}
          <div className="shrink-0 border-b border-line px-4 py-3">
            <DriverBalancesSummaryCards status={null} />
          </div>
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4">
            <DriversWithBalancesTable
              onOpenDriver={goToDriver}
              onBalanceCreated={goToCreatedDriverBalance}
            />
          </div>
        </>
      ) : activeTab === "employee" ? (
        // No summary strip: the employee balances endpoint has no roll-up, and
        // the strip above the other tabs totals driver and vendor balances only.
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4">
          <EmployeeBalancesTable onOpenBalance={goToEmployeeBalance} />
        </div>
      ) : activeTab === "vendor" ? (
        <>
          {/* Company-wide rollup, same as the Driver tab — no driver/vendor split. */}
          <div className="shrink-0 border-b border-line px-4 py-3">
            <DriverBalancesSummaryCards status={null} />
          </div>
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4">
            <VendorsWithBalancesTable
              onOpenVendor={goToVendor}
              onBalanceCreated={goToCreatedVendorBalance}
            />
          </div>
        </>
      ) : null}
    </div>
  );
}
