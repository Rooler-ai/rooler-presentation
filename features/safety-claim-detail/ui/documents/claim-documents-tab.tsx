"use client";

import { useMemo, type ReactNode } from "react";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ReportingBoundary } from "@/shared/ui/error-boundary";

import {
  useClaimDetailQuery,
  useClaimIncidentFileQuery,
} from "../../hooks/use-claim-detail-queries";
import { isClaimClosed } from "../../lib/claim-labels";
import { incidentRecordFiles } from "./claim-documents";
import { ClaimFilesSection } from "./claim-files-section";
import { ClaimLettersSection } from "./claim-letters-section";
import { useClaimDocumentsQuery, useClaimFoldersQuery } from "./use-claim-documents";

const NO_LETTERS: never[] = [];
const NO_FILES: never[] = [];
const NO_FOLDERS: never[] = [];

export interface ClaimDocumentsTabProps {
  claimUuid: string;
  /**
   * Under the Files list: the claim's folder tiles, where a file is uploaded
   * into a folder or deleted (`EntityDocumentTiles` from
   * `widgets/entity-documents`, injected by the route — a feature can't import
   * the files feature). Pass it `bare`: this tab draws the "Folders" heading.
   * Omitted → the list and its folder filter alone.
   */
  foldersSlot?: ReactNode;
}

/**
 * The claim's Documents tab (Part 3 S17.7 / S17.11): "Letters" above "Files"
 * (FRONTEND-320 #25, #26), then the folder tiles. Letters and files come from
 * `GET /claims/{uuid}/documents`; the folder filter from the file manager's
 * per-kind folders. The Files list adds the incident file's records that hold
 * files (`GET /incident-files/{uuid}`, the cached read Linked records and
 * Deadlines share), "From the incident file".
 */
export function ClaimDocumentsTab({ claimUuid, foldersSlot }: ClaimDocumentsTabProps) {
  const documents = useClaimDocumentsQuery(claimUuid);
  const folders = useClaimFoldersQuery(claimUuid);
  const claim = useClaimDetailQuery(claimUuid).data;
  const canUpdate = useCan(PERMISSIONS.CLAIM_UPDATE);
  const fileUuid = claim?.incident_file_uuid ?? claim?.incident?.file_uuid ?? null;
  const incidentFile = useClaimIncidentFileQuery(fileUuid);
  const files = documents.data?.files ?? NO_FILES;
  const records = incidentFile.data?.records;
  const recordFiles = useMemo(() => incidentRecordFiles(records ?? [], files), [records, files]);
  const canUpload = Boolean(claim && canUpdate && !isClaimClosed(claim));

  return (
    <div className="flex flex-col gap-6 bg-surface p-3">
      <ReportingBoundary name="claim-letters" variant="compact">
        <ClaimLettersSection
          claimUuid={claimUuid}
          letters={documents.data?.letters ?? NO_LETTERS}
          isLoading={documents.isLoading}
          claim={claim}
        />
      </ReportingBoundary>
      <ReportingBoundary name="claim-files-list" variant="compact">
        <ClaimFilesSection
          files={files}
          folders={folders.data ?? NO_FOLDERS}
          isLoading={documents.isLoading}
          isError={documents.isError}
          recordFiles={recordFiles}
          claimUuid={canUpload ? claimUuid : undefined}
        />
      </ReportingBoundary>
      {foldersSlot ? (
        <section aria-labelledby="claim-folders-title" className="flex flex-col gap-2">
          <h2 id="claim-folders-title" className="text-lg/6.5 font-medium text-label">
            Folders
          </h2>
          {foldersSlot}
        </section>
      ) : null}
    </div>
  );
}
