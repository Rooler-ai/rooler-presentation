"use client";

import type { ReactNode } from "react";

import { SettingsPageHeader } from "@/shared/ui/settings-page";

import { EmployeeRecurringChargesTable } from "./employee-recurring-charges-table";

export interface EmployeeRecurringChargesPageProps {
  /**
   * The Drivers / Employees switch, drawn between the header and the table. It
   * is the route's: the driver charges are another feature, so the page under
   * `app/` composes the two.
   */
  sectionTabs?: ReactNode;
}

/**
 * Administration › Recurring charges › Employees: every amount that comes off
 * an office employee's pay each month. Filters live on `?employee_filters=`.
 */
export function EmployeeRecurringChargesPage({ sectionTabs }: EmployeeRecurringChargesPageProps) {
  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4">
      <SettingsPageHeader
        title="Recurring charges"
        description="Charges that come off an employee's pay every month: one on each monthly statement."
      />
      {sectionTabs}
      <EmployeeRecurringChargesTable filtersParamKey="employee_filters" autoHeight />
    </div>
  );
}
