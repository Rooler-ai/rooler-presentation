"use client";

import { Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { EXPORT_TABLE_KEYS, useTableExport } from "@/features/data-export";
import { DriverContractsTable } from "@features/hr-driver-contracts";
import {
  ContractRequestsTable,
  usePendingContractRequestsCountQuery,
} from "@/features/hr-contract-requests";
import { EmployeeContractsTable } from "@/features/hr-employee-contracts";
import { OwnerContractsTable } from "@/features/hr-owner-contracts";
import { PERMISSIONS, usePermissions, type Permission } from "@/shared/rbac";
import { ReportingBoundary } from "@/shared/ui/error-boundary";
import { SectionRouteTabs } from "@/shared/ui/section-route-tabs";
import { Spinner } from "@/shared/ui/components/spinner";

const TAB_PARAM = "tab";

/**
 * Contracts, split by who the contract is with (the backend split the domain
 * the same way): Driver — a driver's pay terms; Owner — a vendor owning a
 * truck/trailer and their share of its gross
 * (`/settings/hr/owner-contracts`); Employee — how an office employee is paid
 * (`/settings/hr/employee-contracts`); Requests — drivers' and owners' asks to
 * extend, end or change their contracts (`/settings/hr/contract-requests`).
 * A tab shows with ANY of its read permissions — the route guard lets in
 * anyone who holds at least one.
 */
const CONTRACT_TABS: ReadonlyArray<{
  value: "drivers" | "owners" | "employees" | "requests";
  label: string;
  permissions: readonly Permission[];
}> = [
  { value: "drivers", label: "Driver contracts", permissions: [PERMISSIONS.DRIVER_CONTRACTS_READ] },
  { value: "owners", label: "Owner contracts", permissions: [PERMISSIONS.OWNER_CONTRACTS_READ] },
  {
    value: "employees",
    label: "Employee contracts",
    permissions: [PERMISSIONS.EMPLOYEE_CONTRACTS_READ],
  },
  {
    value: "requests",
    label: "Requests",
    // The list shows the contract kinds the viewer may read: either is enough.
    permissions: [PERMISSIONS.DRIVER_CONTRACTS_READ, PERMISSIONS.OWNER_CONTRACTS_READ],
  },
];

type ContractTabValue = (typeof CONTRACT_TABS)[number]["value"];

function ContractsPageBody() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // `undefined` while auth/me loads — no tab yet, as `useCan` would say.
  const granted = usePermissions();
  const visibleTabs = CONTRACT_TABS.filter((tab) =>
    tab.permissions.some((permission) => granted?.includes(permission) ?? false),
  );
  const employeeContractsExport = useTableExport(EXPORT_TABLE_KEYS.employee_contracts);

  // The tab's badge: how many requests wait on a decision (none drawn at zero).
  const canSeeRequests = visibleTabs.some((tab) => tab.value === "requests");
  const { data: pendingCount } = usePendingContractRequestsCountQuery(canSeeRequests);

  // The tab in the URL when the viewer may open it, else the first they may.
  const tabParam = searchParams.get(TAB_PARAM);
  const activeTab: ContractTabValue | undefined =
    visibleTabs.find((tab) => tab.value === tabParam)?.value ?? visibleTabs[0]?.value;

  const buildHref = (tab: ContractTabValue) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set(TAB_PARAM, tab);
    return `${pathname}?${params.toString()}`;
  };

  return (
    /* Edge to edge, like HR > Drivers and Fleet > Trucks: the tenant shell pads
       every page, and this one cancels that padding so the title row and the
       tab strip run the full width — then puts it back around the table only.
       The title row carries no rule of its own; the underline tabs under it
       are the rule (the PTI section shell does the same). */
    <div className="-mx-4 -my-4 flex min-h-0 flex-1 flex-col md:-mx-6 lg:-mx-8 lg:-my-6">
      <header className="flex h-[55px] shrink-0 items-center bg-surface px-4">
        <h1 className="text-xl leading-8 font-medium text-label">Contracts</h1>
      </header>

      <SectionRouteTabs
        aria-label="Contracts"
        variant="underline"
        className="shrink-0 bg-surface px-4"
        tabs={visibleTabs.map((tab) => ({
          href: buildHref(tab.value),
          label: tab.label,
          count: tab.value === "requests" && pendingCount ? pendingCount : undefined,
        }))}
        activeHref={activeTab ? buildHref(activeTab) : ""}
      />

      <div className="flex min-h-0 flex-1 flex-col px-4 pb-4">
        {activeTab === "drivers" ? <DriverContractsTable /> : null}
        {activeTab === "owners" ? <OwnerContractsTable /> : null}
        {activeTab === "employees" ? (
          <EmployeeContractsTable tableExport={employeeContractsExport} />
        ) : null}
        {activeTab === "requests" ? (
          <ReportingBoundary name="hr-contract-requests">
            <ContractRequestsTable />
          </ReportingBoundary>
        ) : null}
      </div>
    </div>
  );
}

export default function HrContractsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-full items-center justify-center py-16">
          <Spinner />
        </div>
      }
    >
      <ContractsPageBody />
    </Suspense>
  );
}
