"use client";

import { useCallback } from "react";
import { BillsBatchesTable } from "@/features/accounting/bills";
import { useScopedRouter } from "@/shared/ui";

export type VendorAccountingTabProps = {
  vendorUuid: string;
};

/**
 * "Bills" section of the vendor detail page's Main tab (Figma 4065:89205):
 * that vendor's bill batches — `BillsBatchesTable` scoped by `vendorUuid` (the
 * `TollsTable`/`ArInvoicesTable` recipe: `supportsFilter` confirms the endpoint
 * filters on `vendor.uuid` before the query runs). There is no flat "AP bills
 * by vendor" endpoint (only `GET /accounting/bills/batches/{batchUuid}/bills`,
 * per-batch), so this shows the vendor's batches rather than a fan-out across
 * every batch's bills; opening one lands on the existing batch detail route.
 *
 * The heading is the table's own `title`, so it shares the grid's toolbar bar
 * with the settings gear — same as the broker page's AR invoices section.
 */
export function VendorAccountingTab({ vendorUuid }: VendorAccountingTabProps) {
  const router = useScopedRouter();

  const goToBatch = useCallback(
    (batchUuid: string) => {
      router.push(`/accounting/bills/${batchUuid}`);
    },
    [router],
  );

  return (
    <section className="flex min-h-0 flex-1 flex-col bg-surface px-4 pb-3">
      <BillsBatchesTable
        onOpenBatch={goToBatch}
        vendorUuid={vendorUuid}
        hideToolbar
        autoHeight
        title="Bills"
        filtersParamKey="bill_batch_filters"
      />
    </section>
  );
}
