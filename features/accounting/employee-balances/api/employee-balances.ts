/**
 * Thin wrappers around the orval-generated employee-balance endpoints
 * (`/accounting/employee-balances`). No UI, no toasts — hooks own cache + feedback.
 */
import {
  accountingEmployeeBalancesCreateEmployeeBalance,
  accountingEmployeeBalancesDeleteEmployeeBalance,
  accountingEmployeeBalancesEmployeeBalancesQueryConfig,
  accountingEmployeeBalancesGetEmployeeBalance,
  accountingEmployeeBalancesListEmployeeBalances,
  accountingEmployeeBalancesUpdateEmployeeBalance,
} from "@/shared/api/generated/accounting-employee-balances/accounting-employee-balances";
import type {
  AccountingEmployeeBalancesListEmployeeBalancesParams,
  EmployeeBalanceCreate,
  EmployeeBalanceUpdate,
} from "@/shared/api/generated/models";

export const employeeBalancesApi = {
  list: (params: AccountingEmployeeBalancesListEmployeeBalancesParams = {}) =>
    accountingEmployeeBalancesListEmployeeBalances(params),
  queryConfig: () => accountingEmployeeBalancesEmployeeBalancesQueryConfig(),
  /** With `payments` and `schedule`. */
  get: (balanceUuid: string) => accountingEmployeeBalancesGetEmployeeBalance(balanceUuid),
  create: (data: EmployeeBalanceCreate) => accountingEmployeeBalancesCreateEmployeeBalance(data),
  /** Also closes (`status: "closed"` writes off what is left) and reopens. */
  patch: (balanceUuid: string, data: EmployeeBalanceUpdate) =>
    accountingEmployeeBalancesUpdateEmployeeBalance(balanceUuid, data),
  remove: (balanceUuid: string) => accountingEmployeeBalancesDeleteEmployeeBalance(balanceUuid),
};
