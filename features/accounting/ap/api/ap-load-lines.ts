/**
 * Thin wrappers around the AP V2 payroll **load-line** endpoints (trips attached
 * to a driver settlement). Owner: Load lines section.
 */
import {
  accountingApV2PayrollLoadLinesList,
  accountingApV2PayrollLoadLinesPatch,
  accountingApV2PayrollLoadLinesGet,
  accountingApV2PayrollLoadLinesAttach,
  accountingApV2PayrollLoadLinesDelete,
} from "@/shared/api/generated/accounting-—-ap-v2-payroll-load-lines/accounting-—-ap-v2-payroll-load-lines";
import type {
  AccountingApV2PayrollLoadLinesListParams,
  PayrollLoadLineAttach,
  PayrollLoadLineUpdate,
} from "@/shared/api/generated/models";

export const apLoadLinesApi = {
  /**
   * Hand-correct one line's frozen money. Stores exactly what is sent —
   * `driver_pay` is authoritative and the rate fields only record how it was
   * reached; the server derives neither from the other. Pending runs only (409
   * otherwise); run totals recalculate.
   */
  patch: (dplUuid: string, pllUuid: string, data: PayrollLoadLineUpdate) =>
    accountingApV2PayrollLoadLinesPatch(dplUuid, pllUuid, data),
  list: (dplUuid: string, params: AccountingApV2PayrollLoadLinesListParams = {}) =>
    accountingApV2PayrollLoadLinesList(dplUuid, params),
  get: (dplUuid: string, pllUuid: string) => accountingApV2PayrollLoadLinesGet(dplUuid, pllUuid),
  attach: (dplUuid: string, data: PayrollLoadLineAttach) =>
    accountingApV2PayrollLoadLinesAttach(dplUuid, data),
  remove: (dplUuid: string, pllUuid: string) =>
    accountingApV2PayrollLoadLinesDelete(dplUuid, pllUuid),
};
