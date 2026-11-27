/**
 * Employee pay — what office employees are paid, month by month
 * (`/accounting/employee-pay`, `…/employee-pay-runs`, `…/employee-pay-statements`):
 * the month lines (one per person per company per month, with its advances
 * and charges), the pay runs that batch those months and the statements on
 * them, and the report over months. The Employees payable page of the sidebar
 * (`/accounting/employees-payable`) and the run / statement pages under it.
 * Lines come from employee
 * contracts (`features/hr-employee-contracts`).
 */
export { EmployeePayHistory } from "./ui/employee-pay-history";
export {
  EMPLOYEE_PAY_VIEWS,
  EmployeePayView,
  toEmployeePayView,
  type EmployeePayViewKey,
} from "./ui/employee-pay-view";
export { CreateEmployeePayRunView } from "./ui/create-pay-run-view";
export { EmployeePayRunDetailView } from "./ui/pay-run-detail-view";
export { EmployeePayStatementDetailView } from "./ui/pay-statement-detail-view";
export {
  EMPLOYEE_PAY_RUNS_BASE,
  EMPLOYEES_PAYABLE_PATH,
  employeePayRunHref,
  employeePayStatementHref,
  employeesPayableHref,
  newEmployeePayRunHref,
} from "./lib/routes";
