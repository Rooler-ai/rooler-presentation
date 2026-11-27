/**
 * Employee entity — the pay-type vocabulary of office employees, shared by the
 * Employees list (`features/hr-employees`), employee contracts
 * (`features/hr-employee-contracts`), the monthly pay sheet
 * (`features/accounting/employee-pay`) and the invite form.
 * Import from `@/entities/employee` only; deep imports forbidden.
 */
export { employeeContractKeys, employeeKeys, employeePayKeys } from "./api/query-keys";
export { useCommissionBasesQuery } from "./hooks/use-commission-bases-query";
export {
  COMMISSION_RATE_TYPE_LABELS,
  DEFAULT_COMMISSION_BASIS,
  MANUAL_COMMISSION_BASIS,
  describeCommission,
  findCommissionBasis,
  formatUnitCount,
  isCommissionRateType,
  isManualBasis,
  type CommissionTerms,
} from "./lib/commission";
export {
  EMPLOYEE_PAY_TYPES,
  EMPLOYEE_PAY_TYPE_HINTS,
  EMPLOYEE_PAY_TYPE_LABELS,
  describeEmployeePay,
  employeePayTypeLabel,
  formatCommissionPercent,
  isEmployeePayType,
  payTypeHasCommission,
  payTypeHasSalary,
} from "./lib/pay-type";
export { EMPLOYEE_CONTRACT_PARAM, employeeContractHref } from "./lib/contract-link";
export type { EmployeeTableExport } from "./model/table-export";
export { JobTitleInput, useJobTitlesQuery } from "./ui/job-title-input";
export { EmployeePayTypeBadge } from "./ui/pay-type-badge";
