"use client";

import { useCallback } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import {
  PayrollRunsTable,
  RunSettlementsTable,
  type DriverPayrollLineRow,
  type PayrollRunCreateMode,
} from "@/features/accounting/ap";
import { EXPORT_TABLE_KEYS, useTableExport } from "@/features/data-export";
import { DriverSalaryView } from "@/features/reports-driver-salary";
import { useUrlParam } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { appRelativePathname, useScopedHref } from "@/shared/tenancy";
import { useScopedRouter } from "@/shared/ui";
import { SectionRouteTabs } from "@/shared/ui/section-route-tabs";

/** Query param that deep-links the active tab. Absent → Batches. */
const TAB_PARAM = "tab";

/**
 * The drivers' payroll (`ap_payroll:read`, the route guard): the runs, the
 * statements across them, and the driver salary report's two views as tabs of
 * their own — Salary report (what each driver earned, by pay period) and
 * Salary payout (the grid by pay date). They were one "Report" tab with a
 * switch inside until 2026-11-23. The report is the one under Reports → Driver
 * Salary (`report:read`), so the two show only to a reader of reports. The
 * office staff's pay was a tab here until it became its own sidebar page
 * (`/accounting/employees-payable`).
 */
const AP_TABS = [
  { value: "batches", label: "Batches" },
  { value: "statements", label: "Statements" },
  // The values are the salary view's own (`SalaryView`), and `report` is the
  // value the single "Report" tab had: a link to it still opens the report.
  { value: "report", label: "Salary report" },
  { value: "payout", label: "Salary payout" },
] as const;

type ApTabValue = (typeof AP_TABS)[number]["value"];

const isSalaryTab = (tab: ApTabValue): tab is "report" | "payout" =>
  tab === "report" || tab === "payout";

/**
 * In front of the salary views' own URL params on this page (`report_driver`,
 * `report_from`, `report_to` — the two tabs share the dates): the other tabs
 * keep theirs beside them, and a bare `?driver=` here is forwarded to the
 * driver's page.
 */
const REPORT_PARAM_PREFIX = "report_";

/**
 * The switch the "Report" tab had inside: `?tab=report&report_view=payout`
 * was the payout grid. Still read, so such a link opens the Salary payout
 * tab; never written any more.
 */
const LEGACY_VIEW_PARAM = "report_view";

/**
 * Drivers payable shell — "Accounts payable" until the employees' pay left it;
 * the address keeps that name (Figma qACvR0s9rEd08qvY9jio0m, node 736:15729):
 * page title + section tabs over the payroll-runs (Batches) table. Mirrors the
 * AR receivable-tabs layout — `?tab=` deep-links each section and the
 * underline tab bar runs full-bleed against the tenant shell padding.
 */
export function ApPayableTabs() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useScopedRouter();
  const scopedHref = useScopedHref();

  // The salary views read `/reports/payroll/…`, which takes `report:read`.
  const canSeeReport = useCan(PERMISSIONS.REPORT_READ);
  const visibleTabs = AP_TABS.filter((tab) => !isSalaryTab(tab.value) || canSeeReport);

  // The tab in the URL when the viewer may open it, else Batches (an unknown
  // value — a link to the former Employees tab among them — opens Batches too).
  const [tabParam, setTabParam] = useUrlParam(TAB_PARAM, { native: true });
  const requestedTab =
    tabParam === "report" && searchParams.get(LEGACY_VIEW_PARAM) === "payout" ? "payout" : tabParam;
  const activeTab: ApTabValue =
    visibleTabs.find((tab) => tab.value === requestedTab)?.value ?? AP_TABS[0].value;

  // Toolbar "Export" on the tables — same flow as every other table export
  // (opens the export dialog, backend renders the file). Each table sends its
  // own filters and search, so the file matches what is on screen.
  const runsExport = useTableExport(EXPORT_TABLE_KEYS.payroll_runs);
  const statementsExport = useTableExport(EXPORT_TABLE_KEYS.driver_payroll_lines);
  const salaryReportExport = useTableExport(EXPORT_TABLE_KEYS.salary_report);
  const salaryPayoutExport = useTableExport(EXPORT_TABLE_KEYS.salary_payout);

  // Each tab deep-links via `?tab=`, preserving any other params already on the URL.
  const buildHref = (tab: ApTabValue) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set(TAB_PARAM, tab);
    params.delete(LEGACY_VIEW_PARAM);
    return `${pathname}?${params.toString()}`;
  };

  const tabs = visibleTabs.map((tab) => ({ href: buildHref(tab.value), label: tab.label }));

  const goToRun = useCallback(
    (runUuid: string) => {
      router.push(`/accounting/accounts-payable/runs/${runUuid}`);
    },
    [router],
  );

  const goToCreate = useCallback(
    (mode: PayrollRunCreateMode) => {
      router.push(`/accounting/accounts-payable/runs/new?by=${mode}`);
    },
    [router],
  );

  // Statements are company-wide, so each row carries its own run — link through
  // to that run's settlement detail route. `returnTo` sends the detail's back
  // button to this Statements tab instead of the (default) payroll run; built
  // through `scopedHref` so it keeps the company selection too.
  const goToSettlement = useCallback(
    (row: DriverPayrollLineRow) => {
      const returnTo = scopedHref(`${appRelativePathname(pathname)}?${TAB_PARAM}=statements`);
      const query = new URLSearchParams({ returnTo, backLabel: "Back to statements" });
      router.push(
        `/accounting/accounts-payable/runs/${row.run_uuid}/settlements/${row.uuid}?${query.toString()}`,
      );
    },
    [scopedHref, pathname, router],
  );

  return (
    // The tenant shell pads every page by 16/24/32px, but this screen's Figma frame sits
    // flush against the content area and insets its own content by 16px, with the tab
    // underline running full-bleed. Cancel the shell's horizontal padding *and* its top
    // padding (so the title sits flush per Figma 275:17988), re-applying 16px inside; the
    // height gains back the cancelled top padding so the bottom edge stays put.
    <div className="-mx-4 -mt-4 flex h-[calc(100vh-7.5rem)] min-h-0 flex-col md:-mx-6 lg:-mx-8 lg:-mt-6 lg:h-[calc(100vh-7rem)]">
      <h1 className="shrink-0 px-4 py-[11px] text-xl/8 font-medium text-label">Drivers payable</h1>

      <SectionRouteTabs
        className="px-4"
        aria-label="Drivers payable"
        variant="underline"
        tabs={tabs}
        activeHref={buildHref(activeTab)}
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4">
        {activeTab === "batches" ? (
          <PayrollRunsTable
            onOpenRun={goToRun}
            onCreateRun={goToCreate}
            onExportAll={runsExport.onExportAll}
            onExport={runsExport.onExport}
            isExportDisabled={runsExport.isExportDisabled}
            /* Each tab keeps its own `?…_filters=`: the two lists are different
               endpoints, and the other tab's fields come back as "Unknown or
               disallowed filter field". */
            filtersParamKey="batches_filters"
          />
        ) : isSalaryTab(activeTab) ? (
          <div className="flex min-h-0 flex-1 flex-col pt-3">
            <DriverSalaryView
              reportExport={salaryReportExport}
              payoutExport={salaryPayoutExport}
              paramPrefix={REPORT_PARAM_PREFIX}
              // The page's own tabs are the two views; the report's "Open
              // Salary payout" link switches the tab.
              view={activeTab}
              onViewChange={setTabParam}
            />
          </div>
        ) : (
          <RunSettlementsTable
            onOpenSettlement={goToSettlement}
            fillHeight
            onExportAll={statementsExport.onExportAll}
            onExport={statementsExport.onExport}
            isExportDisabled={statementsExport.isExportDisabled}
            filtersParamKey="statements_filters"
          />
        )}
      </div>
    </div>
  );
}
