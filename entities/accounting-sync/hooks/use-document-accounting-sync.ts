import { useAccountingSyncFollowUp } from "./use-accounting-sync-follow-up";
import { useAccountingSyncOffer } from "./use-accounting-sync-offer";
import type { AccountingSyncState } from "../model/accounting-sync";
import type { AccountingSyncDialogRequest } from "../model/sync-run";

export interface UseDocumentAccountingSyncOptions {
  document: AccountingSyncDialogRequest["document"];
  /** The document's own uuid. */
  uuid: string;
  /** What the dialog calls the document: "BL-000013". */
  label: string;
  /** The company the document belongs to; `undefined` while the document loads. */
  companyUuid: string | null | undefined;
  /** The document's `accounting_sync`. */
  sync: AccountingSyncState | null | undefined;
  /**
   * The caches that show the document's sync state — its own read, the lists
   * whose rows carry it, a batch's roll-up. Invalidated when a sync ends.
   */
  invalidateKeys: readonly (readonly unknown[])[];
  /**
   * What `followUp` asks again a few seconds after a write in automatic mode:
   * the document's own read only — two rounds of every list would be a lot to
   * pay after each status change.
   */
  followUpKeys: readonly (readonly unknown[])[];
}

/**
 * Everything a document's page needs of the accounting sync, in one call:
 * whether it is offered the Sync button and what the system is called
 * (`useAccountingSyncOffer`), `dialogRequest()` — what the button hands to
 * `AccountingSyncDialog` — and `followUp`, to call after a write that changes
 * whether the document belongs in the books (`useAccountingSyncFollowUp`). A
 * bill, a settlement and an invoice differ only in their kind and in the
 * caches that show them.
 */
export const useDocumentAccountingSync = ({
  document,
  uuid,
  label,
  companyUuid,
  sync,
  invalidateKeys,
  followUpKeys,
}: UseDocumentAccountingSyncOptions) => {
  const offer = useAccountingSyncOffer({ companyUuid, sync });
  const followUp = useAccountingSyncFollowUp(followUpKeys);

  /** Built when the button is pressed — a new object each time opens the dialog afresh. */
  const dialogRequest = (): AccountingSyncDialogRequest => ({
    document,
    subject: label,
    items: [{ uuid, label, companyUuid }],
    invalidateKeys,
  });

  return { ...offer, dialogRequest, followUp };
};
