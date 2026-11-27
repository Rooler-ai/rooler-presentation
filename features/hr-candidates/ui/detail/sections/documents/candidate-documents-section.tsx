"use client";

import React from "react";

import type { DocumentsGridRead } from "@/shared/api/generated/models";
import { DocumentSlotsGridCard, useDocumentSlotPicker } from "@/shared/ui/document-slots";

import { formatSlotSub } from "../../../../lib/format-slot-sub";
import { DocumentSlotDialog } from "./document-slot-dialog";

export interface CandidateDocumentsSectionProps {
  /** The candidate — its uuid is the hiring case's. */
  candidateUuid: string;
  grid: DocumentsGridRead | null;
  isLoading: boolean;
  /** The grid did not load (the interceptor reported it). */
  isError: boolean;
  className?: string;
}

/**
 * The Documents tab's main column (Figma 5531:78494): "Driver qualification
 * file" over how many slots are on file ("13 of 16 on file" — the user
 * dropped the "· 3 missing" part the backend's `summary` adds), then one tile
 * per slot in the backend's order (the shared `DocumentSlotsGridCard`). A
 * tile opens its slot's modal; closing it hands focus back to that tile.
 */
export const CandidateDocumentsSection = React.memo(function CandidateDocumentsSection({
  candidateUuid,
  grid,
  isLoading,
  isError,
  className,
}: CandidateDocumentsSectionProps) {
  const picker = useDocumentSlotPicker<number>();
  // Read from the grid on every render, so the modal shows the slot as refetched after an upload.
  const pickedTile = grid?.tiles.find((tile) => tile.number === picker.pickedKey) ?? null;

  return (
    <DocumentSlotsGridCard
      title="Driver qualification file"
      summary={
        grid
          ? `${grid.on_file} of ${grid.total} on file`
          : isError
            ? "Could not load the documents."
            : "No documents yet."
      }
      isLoading={isLoading}
      slots={(grid?.tiles ?? []).map((tile) => ({
        key: tile.number,
        title: tile.title,
        subline: formatSlotSub(tile.sub),
        onFile: tile.status !== "missing",
      }))}
      onOpen={picker.open}
      refFor={picker.refFor}
      className={className}
    >
      <DocumentSlotDialog
        open={picker.isOpen}
        tile={pickedTile}
        candidateUuid={candidateUuid}
        onOpenChange={picker.onOpenChange}
      />
    </DocumentSlotsGridCard>
  );
});
