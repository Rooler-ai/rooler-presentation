"use client";

import { useCallback } from "react";
import { useParams, useSearchParams } from "next/navigation";

import { InspectionDetailView, REPAIRS_SECTION_PARAM } from "@/features/inspection";
import { RecordTaskBoard } from "@/features/task-board";
import { useScopedRouter } from "@/shared/ui";
import { SafetyRecordPage } from "@/entities/safety";
import { EntityDocumentTiles } from "@/widgets/entity-documents";

export default function InspectionDetailPage() {
  const router = useScopedRouter();
  const params = useParams<{ inspectionUuid: string }>();
  // The board's "Open repairs" links here with `?section=repairs`.
  const focusRepairs = useSearchParams().get("section") === REPAIRS_SECTION_PARAM;

  const goToList = useCallback(() => {
    router.push("/safety/inspection");
  }, [router]);

  return (
    <SafetyRecordPage>
      <InspectionDetailView
        uuid={params.inspectionUuid}
        onBack={goToList}
        onDeleted={goToList}
        focusRepairs={focusRepairs}
        /* Injected here: a feature may not import another feature (FSD). The
           Documents tab: the inspection's folders as tiles (the claim page's). */
        filesSlot={
          <EntityDocumentTiles ownerType="inspections" ownerUuid={params.inspectionUuid} />
        }
        tasksSlot={(companyUuid) => (
          <RecordTaskBoard
            ownerType="inspections"
            ownerUuid={params.inspectionUuid}
            companyUuid={companyUuid}
          />
        )}
      />
    </SafetyRecordPage>
  );
}
