/**
 * Thin wrappers around the orval-generated AP V2 recurring-charge endpoints
 * (per-driver deduction templates that seed settlement deduction lines).
 * No UI, no toasts — hooks own cache + feedback.
 */
import {
  accountingApV2RecurringChargesList,
  accountingApV2RecurringChargesGet,
  accountingApV2RecurringChargesCreate,
  accountingApV2RecurringChargesPatch,
  accountingApV2RecurringChargesDelete,
  accountingApV2RecurringChargesEnrolled,
  accountingApV2RecurringChargesPayments,
} from "@/shared/api/generated/accounting-—-ap-v2-recurring-charges/accounting-—-ap-v2-recurring-charges";
import type {
  AccountingApV2RecurringChargesListParams,
  RecurringChargeCreate,
  RecurringChargeUpdate,
} from "@/shared/api/generated/models";

export const recurringChargesApi = {
  list: (params: AccountingApV2RecurringChargesListParams = {}) =>
    accountingApV2RecurringChargesList(params),
  get: (recUuid: string) => accountingApV2RecurringChargesGet(recUuid),
  create: (data: RecurringChargeCreate) => accountingApV2RecurringChargesCreate(data),
  patch: (recUuid: string, data: RecurringChargeUpdate) =>
    accountingApV2RecurringChargesPatch(recUuid, data),
  remove: (recUuid: string) => accountingApV2RecurringChargesDelete(recUuid),
  /** Who already holds an active charge of this type, in the selected companies — a create naming one of them is a 409. */
  enrolled: (financialTypeUuid: string) =>
    accountingApV2RecurringChargesEnrolled({ financial_type_uuid: financialTypeUuid }),
  /** Vehicle- or company-targeted only — a driver-targeted charge has no payments (its money lands on the settlement) and 400s. */
  payments: (recUuid: string) => accountingApV2RecurringChargesPayments(recUuid),
};
