import { SubmissionApprovalStatus } from "@/shared/api/generated/models";
import { IconAlertTriangle } from "@/shared/ui/icons";
import { OutlineStatusBadge } from "@/shared/ui/outline-status-badge";

import {
  EMPLOYEE_PAY_STATEMENT_STATUS_CONFIG,
  employeePayRunStatusConfig,
} from "../model/pay-run-status";

/** A pay run's status as the outline pill of a driver payroll run. */
export function PayRunStatusBadge({ status }: { status: string | null | undefined }) {
  const config = employeePayRunStatusConfig(status);
  return (
    <OutlineStatusBadge
      label={config.label}
      className={config.textClassName}
      showCheck={config.showCheck}
    />
  );
}

/** Settled / Unsettled — a statement's own status. */
export function PayStatementStatusBadge({ settled }: { settled: boolean }) {
  const config = settled
    ? EMPLOYEE_PAY_STATEMENT_STATUS_CONFIG.settled
    : EMPLOYEE_PAY_STATEMENT_STATUS_CONFIG.unsettled;
  return (
    <OutlineStatusBadge label={config.label} className={config.textClassName} showCheck={settled} />
  );
}

/**
 * The employee's answer to a statement sent to them — "Looks right" or
 * "Something's wrong" on the emailed page (BAC-547 Part 5.1). Nothing while
 * they have not answered.
 */
export function StatementAnswerBadge({ status }: { status: string | null | undefined }) {
  if (status === SubmissionApprovalStatus.approved) {
    return (
      <OutlineStatusBadge label="Approved by employee" className="text-emerald-600" showCheck />
    );
  }
  if (status === SubmissionApprovalStatus.disapproved) {
    return (
      <OutlineStatusBadge
        label="Disputed by employee"
        className="text-accent-red"
        icon={IconAlertTriangle}
      />
    );
  }
  return null;
}
