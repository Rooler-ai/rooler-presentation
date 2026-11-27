/**
 * Thin wrappers around the orval-generated AP V2 driver-balance endpoints.
 * No UI, no toasts — hooks own cache + feedback.
 */
import {
  accountingApV2BalancesList,
  accountingApV2BalancesGet,
  accountingApV2BalancesCreate,
  accountingApV2BalancesPatch,
  accountingApV2BalancesDelete,
  accountingApV2BalancesClose,
  accountingApV2BalancesReopen,
  accountingApV2BalancesReturn,
  accountingApV2BalancesDrivers,
  accountingApV2BalancesVendors,
  accountingApV2BalancesSummary,
} from "@/shared/api/generated/accounting-—-ap-v2-balances/accounting-—-ap-v2-balances";
import type {
  AccountingApV2BalancesListParams,
  AccountingApV2BalancesDriversParams,
  AccountingApV2BalancesVendorsParams,
  AccountingApV2BalancesSummaryParams,
  BalanceCreate,
  BalanceUpdate,
  BalanceClose,
  BalanceReturn,
} from "@/shared/api/generated/models";

export const apDriverBalancesApi = {
  list: (params: AccountingApV2BalancesListParams = {}) => accountingApV2BalancesList(params),
  /** Drivers with outstanding balances, aggregated per driver. */
  drivers: (params: AccountingApV2BalancesDriversParams = {}) =>
    accountingApV2BalancesDrivers(params),
  /** Vendors with outstanding balances, aggregated per vendor — the vendor
   * twin of `drivers`, field for field. */
  vendors: (params: AccountingApV2BalancesVendorsParams = {}) =>
    accountingApV2BalancesVendors(params),
  /** Aggregate totals across all balances (optionally by status). */
  summary: (params: AccountingApV2BalancesSummaryParams = {}) =>
    accountingApV2BalancesSummary(params),
  get: (balanceUuid: string) => accountingApV2BalancesGet(balanceUuid),
  create: (data: BalanceCreate) => accountingApV2BalancesCreate(data),
  patch: (balanceUuid: string, data: BalanceUpdate) =>
    accountingApV2BalancesPatch(balanceUuid, data),
  remove: (balanceUuid: string) => accountingApV2BalancesDelete(balanceUuid),
  close: (balanceUuid: string, data: BalanceClose = {}) =>
    accountingApV2BalancesClose(balanceUuid, data),
  reopen: (balanceUuid: string) => accountingApV2BalancesReopen(balanceUuid),
  /**
   * Schedule handing back what the account holds. Nothing is paid out here: it
   * moves the finish line back toward zero, and the ordinary sweep raises the
   * earning when a payroll line settles (reversing if that line is recalled).
   */
  returnMoney: (balanceUuid: string, data: BalanceReturn = {}) =>
    accountingApV2BalancesReturn(balanceUuid, data),
};
