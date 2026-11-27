"use client";

import type { EmployeeTableExport } from "@/entities/employee";
import type { EmployeePayLine } from "@/shared/api/generated/models";

import { EmployeePayoutGrid } from "./employee-payout-grid";
import { EmployeeSalaryReport } from "./employee-salary-report";
import { EmployeePayRunsTable } from "./pay-runs-table";
import { EmployeePayStatementsTable } from "./pay-statements-table";

export type EmployeePayViewKey = "batches" | "statements" | "report" | "payout";

/** The views of Employees payable, in the order of the page's tabs — Drivers payable's four. */
export const EMPLOYEE_PAY_VIEWS: readonly { value: EmployeePayViewKey; label: string }[] = [
  { value: "batches", label: "Batches" },
  { value: "statements", label: "Statements" },
  // `report` is the value the single "Report" tab had: a link to it still opens the report.
  { value: "report", label: "Salary report" },
  { value: "payout", label: "Salary payout" },
];

/**
 * The view a `?pay_view=` value names; Batches when it names none — a link to
 * the former Month view (`?pay_view=month`) among them.
 */
export const toEmployeePayView = (value: string | null): EmployeePayViewKey =>
  EMPLOYEE_PAY_VIEWS.find((view) => view.value === value)?.value ?? "batches";

/**
 * Employees payable — one of the four views of the same pay, picked by the
 * page's tabs (`?pay_view=`), the same four Drivers payable has:
 *  - **Batches** (default) — the pay runs, as the drivers' Batches;
 *  - **Statements** — every run's statements, as the drivers' Statements;
 *  - **Salary report** — the months added up per person, with what is still owed;
 *  - **Salary payout** — what left on each pay date, and who is still owed.
 *
 * There is no sheet of one month across everyone: who is still to be paid for
 * a month is the "New pay run" picker, and one person's months are the "Pay by
 * month" block of their page.
 */
export function EmployeePayView({
  view,
  reportExport,
  detailExport,
  onOpenRun,
  onCreateRun,
  onOpenStatement,
}: {
  view: EmployeePayViewKey;
  /** The report's Export (`employee_salary_report`). */
  reportExport?: EmployeeTableExport;
  /** One person's months (`employee_salary_detail`). */
  detailExport?: EmployeeTableExport;
  /** Open a pay run's page. */
  onOpenRun: (runUuid: string) => void;
  /** Open the "New pay run" page. */
  onCreateRun: () => void;
  /** Open a statement's page from the Statements view. */
  onOpenStatement: (line: EmployeePayLine) => void;
}) {
  if (view === "report") {
    return <EmployeeSalaryReport tableExport={reportExport} detailExport={detailExport} />;
  }
  if (view === "payout") {
    return <EmployeePayoutGrid detailExport={detailExport} />;
  }
  if (view === "statements") {
    return <EmployeePayStatementsTable onOpenStatement={onOpenStatement} fillHeight />;
  }
  return <EmployeePayRunsTable onOpenRun={onOpenRun} onCreateRun={onCreateRun} />;
}
