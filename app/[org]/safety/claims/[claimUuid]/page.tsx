"use client";

import { useParams, useSearchParams } from "next/navigation";

import { ClaimDetailScreen, ClaimDocumentsTab } from "@/features/safety-claim-detail";
import { sanitizeFromParam } from "@/shared/lib";
import { SafetyRecordPage } from "@/entities/safety";
import { EntityDocumentTiles } from "@/widgets/entity-documents";

export default function ClaimDetailRoute() {
  const params = useParams<{ claimUuid: string }>();
  const searchParams = useSearchParams();

  // Opened from the claims table (or a truck/driver Claims tab) → "Claims" in
  // the breadcrumb returns to that exact URL, filters included; same `?from=`
  // contract as the truck and load detail routes.
  const from = sanitizeFromParam(searchParams.get("from"));
  const backHref = from ?? `/safety/claims`;

  return (
    <SafetyRecordPage>
      <ClaimDetailScreen
        claimUuid={params.claimUuid}
        backHref={backHref}
        /* Injected here: a feature may not import another feature (FSD). */
        filesSlot={
          <ClaimDocumentsTab
            claimUuid={params.claimUuid}
            /* The backend sends the claim kind's folders in their order. */
            foldersSlot={
              <EntityDocumentTiles ownerType="claims" ownerUuid={params.claimUuid} bare />
            }
          />
        }
      />
    </SafetyRecordPage>
  );
}
