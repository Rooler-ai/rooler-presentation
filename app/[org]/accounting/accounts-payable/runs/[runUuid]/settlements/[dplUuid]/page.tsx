"use client";

import { useCallback } from "react";
import { useParams, useSearchParams } from "next/navigation";

import { SettlementDetailView } from "@/features/accounting/ap";
import { EntityDetailPanels } from "@/widgets/entity-detail-panels";
import { useScopedRouter } from "@/shared/ui";

export default function SettlementDetailPage() {
  const router = useScopedRouter();
  const params = useParams<{ runUuid: string; dplUuid: string }>();
  const searchParams = useSearchParams();
  const { runUuid, dplUuid } = params;

  // When opened from elsewhere (e.g. a bill's linked statements), `returnTo`
  // carries the URL to go back to instead of the run.
  const returnTo = searchParams.get("returnTo");
  const backLabel = searchParams.get("backLabel") ?? undefined;

  const goToRun = useCallback(() => {
    router.push(`/accounting/accounts-payable/runs/${runUuid}`);
  }, [router, runUuid]);

  const goBack = useCallback(() => {
    if (returnTo) {
      router.push(returnTo);
      return;
    }
    goToRun();
  }, [returnTo, router, goToRun]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <SettlementDetailView
        dplUuid={dplUuid}
        runUuid={runUuid}
        onBack={goBack}
        backLabel={backLabel}
        onOpenRun={goToRun}
        onDeleted={goBack}
      />
      <EntityDetailPanels />
    </div>
  );
}
