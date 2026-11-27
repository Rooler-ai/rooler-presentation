/**
 * Employees — the organization's office staff (every member who is not a
 * driver) with their position and hire date (`/hr/employees`). The
 * HR → Employees page. Their pay lives in employee contracts
 * (`features/hr-employee-contracts`) and the monthly pay sheet
 * (`features/accounting/employee-pay`).
 */
export { useEmployeeQuery } from "./hooks/use-employees-query";
export { EmployeeEditDialog } from "./ui/employee-edit-dialog";
export { EmployeeProfile } from "./ui/employee-profile";
export { EmployeesTable } from "./ui/employees-table";
