"use client";

import type { ReactNode } from "react";

import type { SlotRead } from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { DocumentSlotsRailCard, useDocumentSlotPicker } from "@/shared/ui/document-slots";

import {
  documentSlotPill,
  railDocumentSlots,
  useDocumentSlotsQuery,
  type DocumentSlotsOwner,
} from "@/entities/document-slots";

import { DocumentSlotDialog } from "./document-slot-dialog";

export interface RailDocumentsCardProps {
  owner: DocumentSlotsOwner;
  className?: string;
  /** The same owner-specific additions to a slot's modal as the Documents tab takes. */
  renderSlotExtras?: (slot: SlotRead) => ReactNode;
}

/**
 * A truck's, trailer's or driver's rail "Documents" checklist (the candidate rail's card,
 * `DocumentSlotsRailCard`) over the same `document-slots` query as the
 * Documents tab: every slot in order (not-required ones only when they hold a
 * file), each with its pill (Pending / Uploaded / Expiring / Expired, "Needs
 * date", "Needs review"). A row opens the same slot modal, so a file added
 * here shows there too.
 */
export function RailDocumentsCard({ owner, className, renderSlotExtras }: RailDocumentsCardProps) {
  const { data: tab, isLoading, isError } = useDocumentSlotsQuery(owner);
  const { candidatePageHref } = useEntityDetailUrlOpeners();
  const hiringCaseHref = tab?.hiring_case ? candidatePageHref(tab.hiring_case.uuid) : null;
  const picker = useDocumentSlotPicker<string>();
  const slots = railDocumentSlots(tab);
  // Read from the tab on every render, so the modal shows the slot as refetched after an upload.
  const picked = tab?.slots.find((slot) => slot.code === picker.pickedKey) ?? null;

  return (
    <DocumentSlotsRailCard
      isLoading={isLoading}
      isError={isError}
      rows={slots.map((slot) => ({
        key: slot.code,
        label: slot.label,
        pill: documentSlotPill(slot),
      }))}
      onOpen={picker.open}
      refFor={picker.refFor}
      emptyText={`No required documents for this ${owner.type}.`}
      className={className}
    >
      <DocumentSlotDialog
        owner={owner}
        open={picker.isOpen}
        slot={picked}
        onOpenChange={picker.onOpenChange}
        hiringCaseHref={hiringCaseHref}
        extras={picked ? renderSlotExtras?.(picked) : null}
      />
    </DocumentSlotsRailCard>
  );
}
