import { useMemo } from "react";

import {
  countOf,
  useAccountingSyncListOffer,
  type AccountingSyncDialogRequest,
  type AccountingSyncItem,
} from "@/entities/accounting-sync";
import { fetchAllPages } from "@/shared/api/pagination";
import { PERMISSIONS } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import { billsApi } from "../api/bills-requests";
import { billsBatchesKeys, billsKeys } from "../api/query-keys";

/** What the Sync action needs of a bill row. */
interface BillSyncRow {
  uuid: string;
  referenceNumber: string | null;
  companyUuid: string | null;
}

/** What it needs of a batch row — synced as every bill inside it. */
interface BillsBatchSyncRow {
  uuid: string;
  company: { uuid: string } | null;
}

const toItem = (bill: BillSyncRow): AccountingSyncItem => ({
  uuid: bill.uuid,
  label: bill.referenceNumber?.trim() || "Draft bill",
  companyUuid: bill.companyUuid,
});

/**
 * "Sync" for the checked rows of a bills table: `offered` says whether the
 * table gets the action (the user may update bills and there is a platform to
 * sync to), and the two builders make the request `AccountingSyncDialog` takes — for bills, and for batches, which
 * stand for every bill they hold (read when the sync starts, not before).
 */
export const useBillsAccountingSync = () => {
  const scopeKey = useScopeKey();
  const offer = useAccountingSyncListOffer(PERMISSIONS.BILLS_UPDATE);

  return useMemo(() => {
    // The bills' own caches (rows and pages show the state) and the batches' roll-up.
    const invalidateKeys = [billsKeys.all(scopeKey), billsBatchesKeys.all(scopeKey)];
    return {
      // `offered` — the Sync action; `connected` — the "Sync" column; `systemName`.
      ...offer,
      /** `onStarted` — the table's "clear selection", run once the sync has started. */
      forBills: (bills: BillSyncRow[], onStarted?: () => void): AccountingSyncDialogRequest => ({
        document: "bill",
        subject: countOf(bills.length, "bill"),
        items: bills.map(toItem),
        invalidateKeys,
        onStarted,
      }),
      forBatches: (
        batches: BillsBatchSyncRow[],
        onStarted?: () => void,
      ): AccountingSyncDialogRequest => ({
        document: "bill",
        subject: countOf(batches.length, "batch", "batches"),
        invalidateKeys,
        onStarted,
        // Every checked batch at once, each read to its end; the bills keep
        // the batches' order.
        items: async () => {
          const perBatch = await Promise.all(
            batches.map(async (batch) => {
              const bills = await fetchAllPages((pagination) =>
                billsApi.listInBatch(batch.uuid, pagination),
              );
              return bills.map((bill) =>
                toItem({
                  uuid: bill.uuid,
                  referenceNumber: bill.reference_number ?? null,
                  companyUuid: bill.company?.uuid ?? batch.company?.uuid ?? null,
                }),
              );
            }),
          );
          return perBatch.flat();
        },
      }),
    };
  }, [offer, scopeKey]);
};
