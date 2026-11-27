"use client";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { DocumentSlotsRailCard, useDocumentSlotPicker } from "@/shared/ui/document-slots";

import { useCandidateDocumentsGridQuery } from "../../../../hooks/use-candidate-documents-grid-query";
import { railDocumentStatus } from "../../../../lib/rail-document-status";
import { RAIL_DOCUMENT_SLOTS } from "../../../../model/rail-documents";
import { DocumentSlotDialog } from "./document-slot-dialog";

export interface CandidateRailDocumentsCardProps {
  /** The candidate — its uuid is the hiring case's. */
  candidateUuid: string;
  className?: string;
}

/**
 * The rail's "Documents" checklist (Figma 5343:94890, row 14f — the shared
 * `DocumentSlotsRailCard`) for the six slots the design lists, read from the
 * case's qualification-file grid (the Documents tab's request, one cache). A
 * row opens that slot's modal: its file, View / Download, and the upload into
 * the slot — so a file added here is on the Documents tab too. Without
 * `hiring_document:read` there is no card.
 */
export function CandidateRailDocumentsCard({
  candidateUuid,
  className,
}: CandidateRailDocumentsCardProps) {
  const canRead = useCan(PERMISSIONS.HIRING_DOCUMENT_READ);
  const gridQuery = useCandidateDocumentsGridQuery(candidateUuid);
  const picker = useDocumentSlotPicker<string>();

  if (!canRead) return null;

  const tiles = gridQuery.data?.tiles ?? [];
  // A slot the case's pipeline doesn't have is left out.
  const rows = RAIL_DOCUMENT_SLOTS.flatMap((slot) => {
    const tile = tiles.find((candidate) => candidate.doc_type === slot.docType);
    return tile
      ? [{ key: slot.docType, label: slot.label, pill: railDocumentStatus(tile.status) }]
      : [];
  });
  // Read from the grid on every render, so the modal shows the slot as refetched after an upload.
  const pickedTile = tiles.find((tile) => tile.doc_type === picker.pickedKey) ?? null;

  return (
    <DocumentSlotsRailCard
      isLoading={gridQuery.isLoading}
      isError={gridQuery.isError}
      rows={rows}
      onOpen={picker.open}
      refFor={picker.refFor}
      emptyText="No documents on this case."
      className={className}
    >
      <DocumentSlotDialog
        open={picker.isOpen}
        tile={pickedTile}
        candidateUuid={candidateUuid}
        onOpenChange={picker.onOpenChange}
      />
    </DocumentSlotsRailCard>
  );
}
