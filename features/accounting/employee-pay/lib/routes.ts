import { TARGET_COMPANY_PARAM } from "@/shared/tenancy";

/**
 * The Employees payable routes (app-relative; pass them through `ScopedLink` /
 * `useScopedRouter`). One place, so the sidebar's page, the month drawer and
 * the run / statement pages link to the same addresses.
 */
export const EMPLOYEES_PAYABLE_PATH = "/accounting/employees-payable";

export const EMPLOYEE_PAY_RUNS_BASE = `${EMPLOYEES_PAYABLE_PATH}/runs`;

/** Employees payable, on one of its tabs (none — Batches, the default). */
export const employeesPayableHref = (view?: "statements" | "report" | "payout"): string =>
  `${EMPLOYEES_PAYABLE_PATH}${view ? `?pay_view=${view}` : ""}`;

/** The "New pay run" page's own query params. */
export const NEW_PAY_RUN_PARAMS = {
  /** `YYYY-MM`. */
  month: "month",
  /** A person (user uuid) the picker opens with already ticked. */
  employee: "employee",
} as const;

/**
 * The "New pay run" page — on a month (`YYYY-MM`), for a company and with one
 * person already ticked when the link comes from that person's month line.
 */
export const newEmployeePayRunHref = ({
  month,
  companyUuid,
  employeeUuid,
}: { month?: string; companyUuid?: string; employeeUuid?: string } = {}): string => {
  const params = new URLSearchParams();
  if (month) params.set(NEW_PAY_RUN_PARAMS.month, month);
  // The tenancy's own hint for "which company a create form writes to": the
  // page's `useTargetCompanyUuid` picks it up under several selected companies.
  if (companyUuid) params.set(TARGET_COMPANY_PARAM, companyUuid);
  if (employeeUuid) params.set(NEW_PAY_RUN_PARAMS.employee, employeeUuid);
  const query = params.toString();
  return `${EMPLOYEE_PAY_RUNS_BASE}/new${query ? `?${query}` : ""}`;
};

export const employeePayRunHref = (runUuid: string): string =>
  `${EMPLOYEE_PAY_RUNS_BASE}/${runUuid}`;

export const employeePayStatementHref = (runUuid: string, statementUuid: string): string =>
  `${EMPLOYEE_PAY_RUNS_BASE}/${runUuid}/statements/${statementUuid}`;
