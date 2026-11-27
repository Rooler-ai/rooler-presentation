import { useCallback, useMemo } from "react";

import {
  countOf,
  useAccountingSyncFollowUp,
  useAccountingSyncListOffer,
  useDocumentAccountingSync,
  type AccountingSyncDialogRequest,
  type AccountingSyncItem,
  type AccountingSyncState,
} from "@/entities/accounting-sync";
import type { ArInvoiceRead } from "@/shared/api/generated/models";
import { PERMISSIONS } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import { arBatchesKeys, arInvoicesKeys, arLoadPaymentsKeys } from "../api/query-keys";

interface ArAccountingSyncTarget {
  /** The invoice line; `null` while the route is still resolving it. */
  invoiceUuid: string | null;
  loadUuid: string;
  /** The invoice's company — its payments carry none of their own. */
  companyUuid: string | null | undefined;
}

/**
 * An invoice and its payments are booked together: a payment is applied to its
 * invoice, so syncing a payment books the invoice first when needed, taking an
 * invoice out takes its payments out first, and booking it again books them
 * against the new one. Either sync therefore re-reads both.
 *
 * `afterSync` — when a sync ends: the invoice (its own read sits under the
 * batches root, with the batches' roll-up; its row on the Invoices tab) and
 * the load's payment list. `afterWrite` — a few seconds after a write in
 * automatic mode: the invoice's own read and the payment list only.
 */
const useArSyncCaches = ({
  invoiceUuid,
  loadUuid,
}: Pick<ArAccountingSyncTarget, "invoiceUuid" | "loadUuid">) => {
  const scopeKey = useScopeKey();
  return useMemo(() => {
    const payments = arLoadPaymentsKeys.all(scopeKey, loadUuid);
    return {
      afterSync: [arBatchesKeys.all(scopeKey), arInvoicesKeys.all(scopeKey), payments],
      afterWrite: invoiceUuid
        ? [arBatchesKeys.invoiceDetail(scopeKey, invoiceUuid), payments]
        : [payments],
    };
  }, [scopeKey, invoiceUuid, loadUuid]);
};

/**
 * An AR invoice's place in the accounting system (QuickBooks): whether it is
 * offered the Sync button, and `dialogRequest()` for the dialog the button
 * opens. An invoice is booked once it is billed (any status but `pending`); a
 * recalled one is taken back out, and with it every payment — a deleted payment
 * still in the books leaves on this sync too, which is the only way out for it
 * (its row is gone).
 */
export const useArInvoiceAccountingSync = ({
  invoiceUuid,
  loadUuid,
  companyUuid,
  sync,
  label,
}: ArAccountingSyncTarget & {
  sync: AccountingSyncState | null | undefined;
  /** What the dialog calls the invoice — its number. */
  label: string;
}) => {
  const caches = useArSyncCaches({ invoiceUuid, loadUuid });

  return useDocumentAccountingSync({
    document: "invoice",
    uuid: invoiceUuid ?? "",
    label,
    companyUuid,
    sync,
    invalidateKeys: caches.afterSync,
    followUpKeys: caches.afterWrite,
  });
};

/**
 * The payments of one invoice line: `dialogRequest(payment)` — what a row's
 * Sync button hands to `AccountingSyncDialog` — and `followUp`, to call after
 * a payment is added, edited or deleted, since in automatic mode it then syncs
 * on its own a few seconds later.
 */
export const useArPaymentAccountingSync = ({
  invoiceUuid,
  loadUuid,
  companyUuid,
}: ArAccountingSyncTarget) => {
  const { afterSync: invalidateKeys, afterWrite } = useArSyncCaches({ invoiceUuid, loadUuid });
  const followUp = useAccountingSyncFollowUp(afterWrite);

  // Stable: the payments table's columns are memoized on it.
  const dialogRequest = useCallback(
    (payment: { uuid: string; label: string }): AccountingSyncDialogRequest => ({
      document: "payment",
      subject: payment.label,
      items: [{ uuid: payment.uuid, label: payment.label, companyUuid }],
      invalidateKeys,
    }),
    [companyUuid, invalidateKeys],
  );

  return { dialogRequest, followUp };
};

/**
 * "Sync" for the checked invoices of a list — a batch's lines,
 * the Invoices tab: `offered` says whether the list gets the action (the user
 * may update batches and there is a platform to sync to) and `forInvoices` makes
 * the request `AccountingSyncDialog` takes. An invoice that
 * is booked brings its payments with it, as the single button does.
 */
export const useArInvoiceListAccountingSync = () => {
  const scopeKey = useScopeKey();
  const offer = useAccountingSyncListOffer(PERMISSIONS.AR_BATCH_UPDATE);

  return useMemo(
    () => ({
      // `offered` — the Sync action; `connected` — the "Sync" column; `systemName`.
      ...offer,
      /** `onStarted` — the table's "clear selection", run once the sync has started. */
      forInvoices: (
        invoices: ArInvoiceRead[],
        onStarted?: () => void,
      ): AccountingSyncDialogRequest => ({
        document: "invoice",
        subject: countOf(invoices.length, "invoice"),
        items: invoices.map((invoice): AccountingSyncItem => ({
          uuid: invoice.uuid,
          label:
            invoice.invoice_number?.trim() ||
            invoice.load.load_number?.trim() ||
            invoice.load.internal_id?.trim() ||
            "Invoice",
          companyUuid: invoice.company?.uuid ?? null,
        })),
        // An invoice's own read sits under the batches root, with the batches'
        // roll-up; its row is on the Invoices tab.
        invalidateKeys: [arBatchesKeys.all(scopeKey), arInvoicesKeys.all(scopeKey)],
        onStarted,
      }),
    }),
    [offer, scopeKey],
  );
};
