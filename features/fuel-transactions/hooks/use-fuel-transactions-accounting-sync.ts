import { useMemo } from "react";

import {
  countOf,
  useAccountingSyncListOffer,
  type AccountingSyncDialogRequest,
  type AccountingSyncItem,
} from "@/entities/accounting-sync";
import type { FuelTransactionRead } from "@/shared/api/generated/models";
import { PERMISSIONS } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import { fuelTransactionKeys } from "../api/query-keys";
import { formatDate, formatMoney } from "../lib/formatters";

/** What the Sync action needs of a purchase row. */
type FuelSyncRow = Pick<
  FuelTransactionRead,
  | "uuid"
  | "company"
  | "net_amount"
  | "currency"
  | "transaction_at"
  | "post_date"
  | "card"
  | "card_number"
>;

/** A purchase has no number of its own — the result list names it by amount, day and card. */
const toItem = (txn: FuelSyncRow): AccountingSyncItem => {
  const day = txn.transaction_at ?? txn.post_date;
  const last4 = txn.card?.last4?.trim() || txn.card_number.slice(-4);
  return {
    uuid: txn.uuid,
    label: [
      formatMoney(txn.net_amount, txn.currency),
      day ? formatDate(day) : null,
      last4 ? `card •••• ${last4}` : null,
    ]
      .filter(Boolean)
      .join(" · "),
    companyUuid: txn.company?.uuid ?? null,
  };
};

/**
 * "Sync" for the checked rows of the fuel purchases table: `offered` says
 * whether the table gets the action (the user may update purchases and there
 * is a platform to sync to), `forPurchases` makes the request
 * `AccountingSyncDialog` takes.
 *
 * Every purchase may be sent; the answer says what became of it. One that no
 * company owns yet is refused ("Assign it to a company before syncing it"), a
 * refund is skipped.
 */
export const useFuelTransactionsAccountingSync = () => {
  const scopeKey = useScopeKey();
  const offer = useAccountingSyncListOffer(PERMISSIONS.FUEL_TRANSACTION_UPDATE);

  return useMemo(
    () => ({
      // `offered` — the Sync action; `connected` — the "Sync" column; `systemName`.
      ...offer,
      /** `onStarted` — the table's "clear selection", run once the sync has started. */
      forPurchases: (
        purchases: FuelSyncRow[],
        onStarted?: () => void,
      ): AccountingSyncDialogRequest => ({
        document: "fuel",
        subject: countOf(purchases.length, "fuel purchase"),
        items: purchases.map(toItem),
        invalidateKeys: [fuelTransactionKeys.all(scopeKey)],
        onStarted,
      }),
    }),
    [offer, scopeKey],
  );
};
