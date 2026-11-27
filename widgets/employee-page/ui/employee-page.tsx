"use client";

import { useState } from "react";

import { memberStatusPresentation } from "@/entities/member";
import { EmployeePayHistory } from "@/features/accounting/employee-pay";
import { EmployeeContractsTable } from "@/features/hr-employee-contracts";
import { EmployeeEditDialog, EmployeeProfile, useEmployeeQuery } from "@/features/hr-employees";
import { getApiErrorMessage, isNotFoundError } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { NotInSelectionFallback, ReportingBoundary } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { DetailPageSection } from "@/shared/ui/detail";
import { DetailPageHeader } from "@/shared/ui/detail-page-header";

/**
 * One office employee: who they are, their contracts over time and what they
 * were paid month by month. Each block follows its own permission — the
 * profile needs `employee:read` (the route's guard), the contracts
 * `employee_contracts:read`, the pay `employee_pay:read` — so a viewer sees
 * only the blocks they may. The three blocks are three features; this widget
 * is where they meet.
 */
export function EmployeePage({
  employeeUuid,
  backHref,
}: {
  employeeUuid: string;
  /** Where the back arrow returns: the list the page was opened from. */
  backHref: string;
}) {
  const { data: employee, isLoading, isError, error, refetch } = useEmployeeQuery(employeeUuid);
  const canEdit = useCan(PERMISSIONS.EMPLOYEE_UPDATE);
  const canReadContracts = useCan(PERMISSIONS.EMPLOYEE_CONTRACTS_READ);
  const canReadPay = useCan(PERMISSIONS.EMPLOYEE_PAY_READ);
  const [editing, setEditing] = useState(false);

  if (isLoading) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <DetailPageHeader title="Employee" backHref={backHref} />
        <div className="flex flex-col gap-1 bg-surface-secondary pt-1">
          <Skeleton className="h-40 rounded-none" />
          <Skeleton className="h-56 rounded-none" />
        </div>
      </div>
    );
  }

  if (isError || !employee) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <DetailPageHeader title="Employee" backHref={backHref} />
        {isNotFoundError(error) ? (
          <NotInSelectionFallback
            title="Employee not found"
            description="This person is not an office employee of the selected companies. Drivers are not listed here."
            backHref="/hr/employees"
          />
        ) : (
          <div className="flex flex-col items-start gap-2 p-4">
            <p className="text-sm text-label-secondary">
              {getApiErrorMessage(error, "Failed to load the employee")}
            </p>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Try again
            </Button>
          </div>
        )}
      </div>
    );
  }

  const status = memberStatusPresentation(employee.status);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DetailPageHeader
        title={employee.full_name || "Employee"}
        backHref={backHref}
        statusSlot={
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 text-xs font-medium text-label">
            <span
              aria-hidden
              className="size-2 rounded-full"
              style={{ backgroundColor: status.color }}
            />
            {status.label}
          </span>
        }
      >
        {canEdit ? (
          <Button variant="outline" className="h-9 rounded-[10px]" onClick={() => setEditing(true)}>
            Edit
          </Button>
        ) : null}
      </DetailPageHeader>

      <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto bg-surface-secondary pt-1">
        <DetailPageSection title="Profile" className="h-auto">
          <EmployeeProfile employee={employee} />
        </DetailPageSection>

        {canReadContracts ? (
          <DetailPageSection title="Contracts" className="h-auto">
            <ReportingBoundary name="employee-page-contracts">
              <EmployeeContractsTable
                employee={{ uuid: employee.uuid, full_name: employee.full_name }}
              />
            </ReportingBoundary>
          </DetailPageSection>
        ) : null}

        {canReadPay ? (
          <DetailPageSection title="Pay by month" className="h-auto">
            <ReportingBoundary name="employee-page-pay">
              <EmployeePayHistory userUuid={employee.uuid} />
            </ReportingBoundary>
          </DetailPageSection>
        ) : null}
      </div>

      <EmployeeEditDialog employee={editing ? employee : null} onClose={() => setEditing(false)} />
    </div>
  );
}
