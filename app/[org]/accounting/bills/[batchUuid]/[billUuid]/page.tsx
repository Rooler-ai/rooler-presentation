"use client";

import { useCallback } from "react";
import { useParams } from "next/navigation";

import { BillDetailView } from "@/features/accounting/bills";
import { EntityDetailPanels } from "@/widgets/entity-detail-panels";
import { useScopedRouter } from "@/shared/ui";

export default function BillDetailPage() {
  const router = useScopedRouter();
  const params = useParams<{ batchUuid: string; billUuid: string }>();
  const { batchUuid, billUuid } = params;

  const goToBatch = useCallback(() => {
    router.push(`/accounting/bills/${batchUuid}`);
  }, [router, batchUuid]);

  return (
    <>
      <BillDetailView
        billUuid={billUuid}
        batchUuid={batchUuid}
        onBack={goToBatch}
        onDeleted={goToBatch}
      />
      <EntityDetailPanels />
    </>
  );
}
