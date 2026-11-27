/**
 * The lifecycle of an employee pay run and of the statements on it — the same
 * one a driver payroll run has: a run goes pending → reviewed → paid, one step
 * at a time and both ways; a statement is unsettled or settled.
 */
export const EMPLOYEE_PAY_RUN_STATUSES = ["pending", "reviewed", "paid"] as const;
export type EmployeePayRunStatus = (typeof EMPLOYEE_PAY_RUN_STATUSES)[number];

export const isEmployeePayRunStatus = (value: unknown): value is EmployeePayRunStatus =>
  EMPLOYEE_PAY_RUN_STATUSES.includes(value as EmployeePayRunStatus);

export interface PayStatusConfig {
  label: string;
  /** Text colour of the outline pill and of the button that leads to the status. */
  textClassName: string;
  /** A trailing check on the pill — the "done" states. */
  showCheck?: boolean;
}

/** The palette of the driver payroll run's pills (`features/accounting/ap`). */
export const EMPLOYEE_PAY_RUN_STATUS_CONFIG: Record<EmployeePayRunStatus, PayStatusConfig> = {
  pending: { label: "Pending", textClassName: "text-accent-orange" },
  reviewed: { label: "Reviewed", textClassName: "text-blue-600" },
  paid: { label: "Paid", textClassName: "text-emerald-600", showCheck: true },
};

const FALLBACK: PayStatusConfig = { label: "—", textClassName: "text-label-secondary" };

/** Safe for a status the client does not know yet: its own name, in grey. */
export const employeePayRunStatusConfig = (status: string | null | undefined): PayStatusConfig => {
  if (isEmployeePayRunStatus(status)) return EMPLOYEE_PAY_RUN_STATUS_CONFIG[status];
  return status
    ? { ...FALLBACK, label: status.charAt(0).toUpperCase() + status.slice(1).replaceAll("_", " ") }
    : FALLBACK;
};

/** The step forward a run offers as a button; `null` once it is paid. */
export const nextEmployeePayRunStatus = (status: string): EmployeePayRunStatus | null => {
  const index = EMPLOYEE_PAY_RUN_STATUSES.indexOf(status as EmployeePayRunStatus);
  return index === -1 ? null : (EMPLOYEE_PAY_RUN_STATUSES[index + 1] ?? null);
};

/** The step back a run offers in its "⋮" menu; `null` while it is pending. */
export const previousEmployeePayRunStatus = (status: string): EmployeePayRunStatus | null => {
  const index = EMPLOYEE_PAY_RUN_STATUSES.indexOf(status as EmployeePayRunStatus);
  return index <= 0 ? null : (EMPLOYEE_PAY_RUN_STATUSES[index - 1] ?? null);
};

export const EMPLOYEE_PAY_STATEMENT_STATUS_CONFIG = {
  unsettled: { label: "Unsettled", textClassName: "text-label-secondary" },
  settled: { label: "Settled", textClassName: "text-emerald-600", showCheck: true },
} satisfies Record<string, PayStatusConfig>;

/**
 * What a month's place on a run allows (the backend's rules, mirrored so the UI
 * never offers a control that answers 409):
 *  - figures, advances and charges change while the month is on no run or on a
 *    pending one (`run_not_pending` otherwise);
 *  - a month is paid only once it is on a run (`not_on_run`), in any run status;
 *  - a paid month is recalled until its run is paid (`run_paid`).
 */
export const payRunAllows = (runStatus: string | null | undefined) => ({
  edit: runStatus == null || runStatus === "pending",
  settle: runStatus != null,
  recall: runStatus != null && runStatus !== "paid",
});
