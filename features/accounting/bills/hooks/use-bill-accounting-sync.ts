import { useMemo } from "react";

import { useDocumentAccountingSync, type AccountingSyncState } from "@/entities/accounting-sync";
import { useScopeKey } from "@/shared/tenancy";

import { billsBatchesKeys, billsKeys } from "../api/query-keys";

/**
 * A bill's place in the accounting system (QuickBooks): whether it is offered
 * the Sync button, `dialogRequest()` for the dialog the button opens, and
 * `followUp` — call it after a status change, since in automatic mode the bill
 * then syncs on its own a few seconds later (its own read is asked again). The
 * bill's caches (its own read, the lists whose rows show its state) and the
 * batches' roll-up are re-read when a sync ends.
 */
export const useBillAccountingSync = (
  billUuid: string,
  bill:
    | {
        company: { uuid: string };
        reference_number?: string | null;
        accounting_sync?: AccountingSyncState | null;
      }
    | undefined,
) => {
  const scopeKey = useScopeKey();
  const invalidateKeys = useMemo(
    () => [billsKeys.all(scopeKey), billsBatchesKeys.all(scopeKey)],
    [scopeKey],
  );
  const followUpKeys = useMemo(() => [billsKeys.detail(scopeKey, billUuid)], [scopeKey, billUuid]);

  return useDocumentAccountingSync({
    document: "bill",
    uuid: billUuid,
    label: bill?.reference_number?.trim() || "Draft bill",
    companyUuid: bill?.company.uuid,
    sync: bill?.accounting_sync,
    invalidateKeys,
    followUpKeys,
  });
};
