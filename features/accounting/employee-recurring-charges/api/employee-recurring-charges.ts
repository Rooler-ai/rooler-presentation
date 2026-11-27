/**
 * Thin wrappers around the orval-generated employee recurring-charge endpoints
 * (`/accounting/employee-recurring-charges`). No UI, no toasts — hooks own
 * cache + feedback.
 */
import {
  accountingEmployeeRecurringChargesCreateEmployeeRecurringCharge,
  accountingEmployeeRecurringChargesDeleteEmployeeRecurringCharge,
  accountingEmployeeRecurringChargesEmployeeRecurringChargesQueryConfig,
  accountingEmployeeRecurringChargesListEmployeeRecurringCharges,
  accountingEmployeeRecurringChargesUpdateEmployeeRecurringCharge,
} from "@/shared/api/generated/accounting-employee-recurring-charges/accounting-employee-recurring-charges";
import type {
  AccountingEmployeeRecurringChargesListEmployeeRecurringChargesParams,
  EmployeeRecurringChargeCreate,
  EmployeeRecurringChargeUpdate,
} from "@/shared/api/generated/models";

export const employeeRecurringChargesApi = {
  list: (params: AccountingEmployeeRecurringChargesListEmployeeRecurringChargesParams = {}) =>
    accountingEmployeeRecurringChargesListEmployeeRecurringCharges(params),
  queryConfig: () => accountingEmployeeRecurringChargesEmployeeRecurringChargesQueryConfig(),
  create: (data: EmployeeRecurringChargeCreate) =>
    accountingEmployeeRecurringChargesCreateEmployeeRecurringCharge(data),
  /** A change applies from the next statement; charges already raised stay. */
  patch: (chargeUuid: string, data: EmployeeRecurringChargeUpdate) =>
    accountingEmployeeRecurringChargesUpdateEmployeeRecurringCharge(chargeUuid, data),
  /** Stops the charge. What it already put on statements stays. */
  remove: (chargeUuid: string) =>
    accountingEmployeeRecurringChargesDeleteEmployeeRecurringCharge(chargeUuid),
};
