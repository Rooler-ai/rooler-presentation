/**
 * Thin wrappers around the AP V2 **pay-line** endpoints. Pay lines are money
 * paid TO the driver (bonus / reimbursement / other) and live at the top level
 * of the domain — attach to a settlement by passing `driver_payroll_line_uuid`
 * on create (or filter on list).
 */
import {
  accountingApV2PayLinesList,
  accountingApV2PayLinesGet,
  accountingApV2PayLinesCreate,
  accountingApV2PayLinesPatch,
  accountingApV2PayLinesDelete,
  accountingApV2PayLinesInclude,
  accountingApV2PayLinesExclude,
} from "@/shared/api/generated/accounting-—-ap-v2-pay-lines/accounting-—-ap-v2-pay-lines";
import type {
  AccountingApV2PayLinesListParams,
  PayLineCreate,
  PayLineInclude,
  PayLineUpdate,
} from "@/shared/api/generated/models";

export const apPayLinesApi = {
  list: (params: AccountingApV2PayLinesListParams = {}) => accountingApV2PayLinesList(params),
  get: (lineUuid: string) => accountingApV2PayLinesGet(lineUuid),
  create: (data: PayLineCreate) => accountingApV2PayLinesCreate(data),
  patch: (lineUuid: string, data: PayLineUpdate) => accountingApV2PayLinesPatch(lineUuid, data),
  remove: (lineUuid: string) => accountingApV2PayLinesDelete(lineUuid),
  include: (lineUuid: string, data: PayLineInclude) =>
    accountingApV2PayLinesInclude(lineUuid, data),
  exclude: (lineUuid: string) => accountingApV2PayLinesExclude(lineUuid),
};
