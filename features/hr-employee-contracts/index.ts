/**
 * Employee contracts — how an office employee (any member who is not a driver)
 * is paid in one company: a monthly amount, a percent of their own delivered
 * loads, or both (`/settings/hr/employee-contracts`). The Contracts page's
 * third tab; the dialog is also opened from the Employees list.
 */
export { EmployeeContractsTable } from "./ui/employee-contracts-table";
export {
  EmployeeContractFormDialog,
  type EmployeeContractFormDialogProps,
} from "./ui/employee-contract-form-dialog";
