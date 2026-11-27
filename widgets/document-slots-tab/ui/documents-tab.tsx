"use client";

import type { ReactNode } from "react";

import type { SlotRead } from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { formatDate } from "@/shared/lib/format";
import { ReportingBoundary, ScopedLink } from "@/shared/ui";
import { DocumentSlotsGridCard, useDocumentSlotPicker } from "@/shared/ui/document-slots";

import {
  documentSlotGroups,
  documentSlotSubline,
  documentsOnFileSummary,
  isSlotOnFile,
  useDocumentSlotsQuery,
  type DocumentSlotsOwner,
} from "@/entities/document-slots";

import { DocumentSlotDialog } from "./document-slot-dialog";
import { LinkedFilesCard } from "./linked-files-card";
import { OtherFilesCard } from "./other-files-card";

export interface DocumentsTabProps {
  owner: DocumentSlotsOwner;
  /**
   * Owner-specific additions to one slot's modal, above the upload well (a
   * driver's "Request from driver" on its CDL / medical card slots). Return
   * null for slots that get none.
   */
  renderSlotExtras?: (slot: SlotRead) => ReactNode;
}

/** The empty grid's title per owner. */
const TAB_TITLE: Record<DocumentSlotsOwner["type"], string> = {
  truck: "Truck documents",
  trailer: "Trailer documents",
  driver: "Driver documents",
};

/**
 * A truck's, trailer's or driver's Documents tab over
 * `GET /{trucks|trailers|drivers}/{uuid}/document-slots` (`docs/guides/fleet/09-document-slots.md`) — the candidate
 * page's slot grid: one `DocumentSlotsGridCard` per slot group ("This truck" /
 * "This trailer", "Hooked-up trailer", "Carrier", "Other"), "N of M on file"
 * under each. A
 * tile opens the slot modal (the file, its history, View / Download / Delete,
 * upload with dates). Under the grids, the truck's other files (anything not
 * in a slot, with Move to slot / Delete) and the linked files (inspection
 * reports, insurance schedules — read-only, each opens its record). A driver
 * who came through hiring gets a line on top linking the hiring case, where
 * the hire-time documents are changed.
 */
export function DocumentsTab({ owner, renderSlotExtras }: DocumentsTabProps) {
  const { data: tab, isLoading, isError } = useDocumentSlotsQuery(owner);
  const { candidatePageHref } = useEntityDetailUrlOpeners();
  const hiringCase = tab?.hiring_case ?? null;
  // The candidate page is keyed by the hiring case.
  const hiringCaseHref = hiringCase ? candidatePageHref(hiringCase.uuid) : null;
  const picker = useDocumentSlotPicker<string>();
  const groups = documentSlotGroups(tab);
  // Read from the tab on every render, so the modal shows the slot as refetched after an upload.
  const picked = tab?.slots.find((slot) => slot.code === picker.pickedKey) ?? null;

  return (
    <div className="flex min-h-full flex-col gap-1">
      {hiringCase && hiringCaseHref ? (
        <p className="bg-surface px-4 py-3 text-sm/5 font-medium text-label-secondary">
          Came through hiring
          {hiringCase.phase ? ` · ${hiringCase.phase.replace(/_/g, " ")}` : ""}
          {hiringCase.hired_at ? ` · hired ${formatDate(hiringCase.hired_at)}` : ""} ·{" "}
          <ScopedLink href={hiringCaseHref} className="font-semibold text-primary hover:underline">
            Open the hiring case
          </ScopedLink>
        </p>
      ) : null}
      <ReportingBoundary name="document-slots" variant="compact" fallbackClassName="h-64">
        {isLoading || groups.length === 0 ? (
          <DocumentSlotsGridCard
            title={TAB_TITLE[owner.type]}
            summary={isError ? "Could not load the documents." : "No required documents yet."}
            isLoading={isLoading}
            slots={[]}
            onOpen={picker.open}
          />
        ) : (
          groups.map((group) => (
            <DocumentSlotsGridCard
              key={group.key}
              title={group.title}
              summary={documentsOnFileSummary(group.slots)}
              isLoading={false}
              slots={group.slots.map((slot) => ({
                key: slot.code,
                title: slot.label,
                subline: documentSlotSubline(slot),
                onFile: isSlotOnFile(slot),
              }))}
              onOpen={picker.open}
              refFor={picker.refFor}
            />
          ))
        )}
        <DocumentSlotDialog
          owner={owner}
          open={picker.isOpen}
          slot={picked}
          onOpenChange={picker.onOpenChange}
          hiringCaseHref={hiringCaseHref}
          extras={picked ? renderSlotExtras?.(picked) : null}
        />
      </ReportingBoundary>

      <ReportingBoundary name="document-other-files" variant="compact" fallbackClassName="h-40">
        <OtherFilesCard owner={owner} />
      </ReportingBoundary>

      <ReportingBoundary name="document-linked-files" variant="compact" fallbackClassName="h-40">
        <LinkedFilesCard owner={owner} />
      </ReportingBoundary>
    </div>
  );
}
