/**
 * Thin wrapper around the orval-generated asset-ledger endpoint.
 * No UI, no toasts — the hook owns cache + loading state.
 */
import { accountingAssetLedgerGetAssets } from "@/shared/api/generated/accounting-asset-ledger/accounting-asset-ledger";
import type { AccountingAssetLedgerGetAssetsParams } from "@/shared/api/generated/models";

export const assetLedgerApi = {
  list: (params: AccountingAssetLedgerGetAssetsParams = {}) =>
    accountingAssetLedgerGetAssets(params),
};
