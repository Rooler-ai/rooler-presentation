/**
 * Thin wrappers around the AP V2 **charge-line** endpoints. Charge lines are
 * money charged FROM the driver (advance / recurring / penalty / other) and
 * live at the top level of the domain — attach to a settlement by passing
 * `driver_payroll_line_uuid` on create (or filter on list).
 */
import {
  accountingApV2ChargeLinesList,
  accountingApV2ChargeLinesGet,
  accountingApV2ChargeLinesCreate,
  accountingApV2ChargeLinesPatch,
  accountingApV2ChargeLinesDelete,
  accountingApV2ChargeLinesInclude,
  accountingApV2ChargeLinesExclude,
} from "@/shared/api/generated/accounting-—-ap-v2-charge-lines/accounting-—-ap-v2-charge-lines";
import type {
  AccountingApV2ChargeLinesListParams,
  ChargeLineCreate,
  ChargeLineInclude,
  ChargeLineUpdate,
} from "@/shared/api/generated/models";

export const apChargeLinesApi = {
  list: (params: AccountingApV2ChargeLinesListParams = {}) => accountingApV2ChargeLinesList(params),
  get: (lineUuid: string) => accountingApV2ChargeLinesGet(lineUuid),
  create: (data: ChargeLineCreate) => accountingApV2ChargeLinesCreate(data),
  patch: (lineUuid: string, data: ChargeLineUpdate) =>
    accountingApV2ChargeLinesPatch(lineUuid, data),
  remove: (lineUuid: string) => accountingApV2ChargeLinesDelete(lineUuid),
  include: (lineUuid: string, data: ChargeLineInclude) =>
    accountingApV2ChargeLinesInclude(lineUuid, data),
  exclude: (lineUuid: string) => accountingApV2ChargeLinesExclude(lineUuid),
};
