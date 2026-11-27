/**
 * Thin wrappers around the AP V2 **accessory-line** endpoints. Accessory lines
 * are top-level (per load + driver) and are then `include`d into a settlement
 * (and can be `exclude`d back to pending). Owner: Accessory lines section.
 */
import {
  accountingApV2AccessoryLinesList,
  accountingApV2AccessoryLinesGet,
  accountingApV2AccessoryLinesCreate,
  accountingApV2AccessoryLinesPatch,
  accountingApV2AccessoryLinesDelete,
  accountingApV2AccessoryLinesInclude,
  accountingApV2AccessoryLinesExclude,
} from "@/shared/api/generated/accounting-—-ap-v2-accessory-lines/accounting-—-ap-v2-accessory-lines";
import type {
  AccountingApV2AccessoryLinesListParams,
  PayrollAccessoryLineCreate,
  PayrollAccessoryLineInclude,
  PayrollAccessoryLineUpdate,
} from "@/shared/api/generated/models";

export const apAccessoryLinesApi = {
  list: (params: AccountingApV2AccessoryLinesListParams = {}) =>
    accountingApV2AccessoryLinesList(params),
  get: (lineUuid: string) => accountingApV2AccessoryLinesGet(lineUuid),
  create: (data: PayrollAccessoryLineCreate) => accountingApV2AccessoryLinesCreate(data),
  patch: (lineUuid: string, data: PayrollAccessoryLineUpdate) =>
    accountingApV2AccessoryLinesPatch(lineUuid, data),
  remove: (lineUuid: string) => accountingApV2AccessoryLinesDelete(lineUuid),
  include: (lineUuid: string, data: PayrollAccessoryLineInclude) =>
    accountingApV2AccessoryLinesInclude(lineUuid, data),
  exclude: (lineUuid: string) => accountingApV2AccessoryLinesExclude(lineUuid),
};
