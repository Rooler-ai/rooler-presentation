"use client";

import { Suspense, useCallback } from "react";

import { BillsBatchesTable } from "@/features/accounting/bills";
import { useScopedRouter } from "@/shared/ui";

/** Bills landing (Figma 918:35820): 54px title bar + full-height batches table. */
function BillsContent() {
  const router = useScopedRouter();

  const goToBatch = useCallback(
    (batchUuid: string) => {
      router.push(`/accounting/bills/${batchUuid}`);
    },
    [router],
  );

  return (
    // Full-bleed against the tenant shell padding, mirroring the AP landings.
    <div className="-mx-4 -mt-4 flex h-[calc(100vh-7.5rem)] min-h-0 flex-col md:-mx-6 lg:-mx-8 lg:-mt-6 lg:h-[calc(100vh-7rem)]">
      <h1 className="shrink-0 border-b border-line px-4 py-[11px] text-xl/8 font-medium text-label">
        Bills
      </h1>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4">
        <BillsBatchesTable onOpenBatch={goToBatch} />
      </div>
    </div>
  );
}

export default function BillsPage() {
  return (
    <Suspense fallback={<div>Loading…</div>}>
      <BillsContent />
    </Suspense>
  );
}
