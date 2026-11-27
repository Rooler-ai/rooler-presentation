/**
 * Thin wrappers around the AP V2 **installment** endpoints. No UI, no toasts —
 * hooks own cache + feedback.
 */
import {
  accountingApV2InstallmentsGet,
  accountingApV2InstallmentsList,
  accountingApV2InstallmentsTransition,
} from "@/shared/api/generated/accounting-—-ap-v2-installments/accounting-—-ap-v2-installments";
import type {
  AccountingApV2InstallmentsListParams,
  InstallmentManualStatus,
} from "@/shared/api/generated/models";

export const apInstallmentsApi = {
  list: (params: AccountingApV2InstallmentsListParams = {}) =>
    accountingApV2InstallmentsList(params),
  get: (installmentUuid: string) => accountingApV2InstallmentsGet(installmentUuid),
  /**
   * Move one row by hand. `skipped` bypasses this period (the pending tail
   * regrows, so the amount is picked up later), `cancelled` voids it, and
   * `pending` puts either back in line.
   *
   * `applied` is not settable here — it means money moved, and money moves
   * through a charge line (collected) or a pay line (handed back). To settle one
   * outside a payroll run, raise that line instead and the installment applies
   * through the normal path.
   */
  transition: (installmentUuid: string, status: InstallmentManualStatus) =>
    accountingApV2InstallmentsTransition(installmentUuid, { status }),
};
