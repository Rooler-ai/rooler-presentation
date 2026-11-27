"use client";

import { useCallback } from "react";
import { useParams } from "next/navigation";

import { BillsBatchDetailView } from "@/features/accounting/bills";
import { EntityDetailPanels } from "@/widgets/entity-detail-panels";
import { useScopedRouter } from "@/shared/ui";

export default function BillsBatchDetailPage() {
  const router = useScopedRouter();
  const params = useParams<{ batchUuid: string }>();
  const { batchUuid } = params;

  const goToList = useCallback(() => {
    router.push("/accounting/bills");
  }, [router]);

  const goToBill = useCallback(
    (billUuid: string) => {
      router.push(`/accounting/bills/${batchUuid}/${billUuid}`);
    },
    [router, batchUuid],
  );

  return (
    <>
      <BillsBatchDetailView
        batchUuid={batchUuid}
        onBack={goToList}
        onDeleted={goToList}
        onOpenBill={goToBill}
      />
      <EntityDetailPanels />
    </>
  );
}
