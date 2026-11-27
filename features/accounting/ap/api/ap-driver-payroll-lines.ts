/**
 * Thin wrappers around the orval-generated AP V2 driver-payroll-line (per-driver
 * settlement) endpoints. No UI, no toasts — hooks own cache + feedback.
 */
import {
  accountingApV2DriverPayrollLinesList,
  accountingApV2DriverPayrollLinesGet,
  accountingApV2DriverPayrollLinesTotals,
  accountingApV2DriverPayrollLinesTransition,
  accountingApV2DriverPayrollLinesRecall,
  accountingApV2DriverPayrollLinesDelete,
  accountingApV2DriverPayrollLinesPdf,
  accountingApV2DriverPayrollLinesLock,
  accountingApV2DriverPayrollLinesUnlock,
} from "@/shared/api/generated/accounting-—-ap-v2-driver-payroll-lines/accounting-—-ap-v2-driver-payroll-lines";
import type {
  AccountingApV2DriverPayrollLinesListParams,
  AccountingApV2DriverPayrollLinesPdfParams,
  DriverPayrollLineLockRequest,
  DriverPayrollLineStatusChange,
} from "@/shared/api/generated/models";

export const apDriverPayrollLinesApi = {
  list: (params: AccountingApV2DriverPayrollLinesListParams = {}) =>
    accountingApV2DriverPayrollLinesList(params),
  get: (dplUuid: string) => accountingApV2DriverPayrollLinesGet(dplUuid),
  totals: (dplUuid: string) => accountingApV2DriverPayrollLinesTotals(dplUuid),
  transition: (dplUuid: string, data: DriverPayrollLineStatusChange) =>
    accountingApV2DriverPayrollLinesTransition(dplUuid, data),
  recall: (dplUuid: string) => accountingApV2DriverPayrollLinesRecall(dplUuid),
  /**
   * Freeze the settlement by hand without settling it — every write beneath it
   * answers 409 until unlocked. `reason` is free text shown to whoever is
   * refused next, so it is worth filling in.
   */
  lock: (dplUuid: string, data: DriverPayrollLineLockRequest = {}) =>
    accountingApV2DriverPayrollLinesLock(dplUuid, data),
  /**
   * Release the record lock without touching settled/unsettled — for the case
   * where the freeze itself is the obstacle. Use `recall` instead when the
   * figures need to change: that also reverses the realized balances.
   */
  unlock: (dplUuid: string) => accountingApV2DriverPayrollLinesUnlock(dplUuid),
  remove: (dplUuid: string) => accountingApV2DriverPayrollLinesDelete(dplUuid),
  pdf: (dplUuid: string, params?: AccountingApV2DriverPayrollLinesPdfParams) =>
    accountingApV2DriverPayrollLinesPdf(dplUuid, params),
};
