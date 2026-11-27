"use client";

import { useState } from "react";
import { useMutationState } from "@tanstack/react-query";

import type {
  BinderDetailRead,
  BinderDocumentRead,
  BinderGroupRead,
} from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast } from "@/shared/ui";
import { IconFolder } from "@/shared/ui/icons";

import { binderVisibilityMutationKey, useBinderVisibilityMutation } from "../../../hooks";
import { visibleBinderGroups } from "../../../lib/binder-documents";
import { BinderDocumentRow, BINDER_SWITCH_COLUMN_CLASS } from "./binder-document-row";
import { BinderDocumentUploadDialog } from "./binder-document-upload-dialog";
import { useScopeKey } from "@/shared/tenancy";

/** One group's block: its title and note, the "Shown when scanned" column header, then the rows in one frame. */
function BinderGroupBlock({
  group,
  canUpdate,
  switchingTypes,
  onShownChange,
  onUpload,
}: {
  group: BinderGroupRead;
  canUpdate: boolean;
  /** Document types whose visibility call is in flight. */
  switchingTypes: ReadonlySet<string>;
  onShownChange: (document: BinderDocumentRead, shown: boolean) => void;
  onUpload: (document: BinderDocumentRead) => void;
}) {
  const headingId = `binder-group-${group.key}`;
  const hasDocuments = group.documents.length > 0;
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2 bg-surface p-3">
      <div className="flex items-end gap-3 pl-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <h4 id={headingId} className="text-base/6 font-semibold text-label">
            {group.title}
          </h4>
          {group.note ? (
            <p className="text-sm/5 font-medium text-label-tertiary">{group.note}</p>
          ) : null}
        </div>
        {hasDocuments ? (
          <p
            className={cn(
              "pr-3 text-center text-xs/4 font-medium text-label-tertiary",
              BINDER_SWITCH_COLUMN_CLASS,
            )}
          >
            Shown when scanned
          </p>
        ) : null}
      </div>
      {hasDocuments ? (
        <ul className="divide-y divide-line rounded-2xl border border-line">
          {group.documents.map((document) => (
            <BinderDocumentRow
              key={document.document_type}
              document={document}
              canUpdate={canUpdate}
              isSwitching={switchingTypes.has(document.document_type)}
              onShownChange={(shown) => onShownChange(document, shown)}
              onUpload={() => onUpload(document)}
            />
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/**
 * The Binder tab's main column (§38, `docs/guides/fleet/03-binders.md`): what
 * this truck must carry at a roadside inspection, computed by the server from
 * the truck's facts. A header with the server's one-line summary and what the
 * switches and mediums mean; the groups in the server's order (truck, trailer,
 * state permits, carrier, other — empty ones dropped, except permits, whose
 * note says they aren't tracked yet); then what this truck doesn't need and
 * why, and the server's footer (the paper-logs note). With `truck:update` a
 * row's switch shows it to officers and its Upload / Replace opens the upload
 * modal; without it the switches are read-only and there's nothing to upload.
 */
export function BinderDocumentsSection({
  truckUuid,
  binder,
}: {
  truckUuid: string;
  binder: BinderDetailRead;
}) {
  const scopeKey = useScopeKey();
  const canUpdate = useCan(PERMISSIONS.TRUCK_UPDATE);
  const visibility = useBinderVisibilityMutation(truckUuid);
  const [uploadOpen, setUploadOpen] = useState(false);
  // Kept after close so the modal fades out with its content.
  const [uploading, setUploading] = useState<BinderDocumentRead | null>(null);

  // Every toggle in flight, not just the last one: each row's switch stays
  // disabled while its own PUT runs.
  const switchingTypes = new Set(
    useMutationState({
      filters: {
        mutationKey: binderVisibilityMutationKey(scopeKey, truckUuid),
        status: "pending",
      },
      select: (mutation) =>
        (mutation.state.variables as { documentType: string } | undefined)?.documentType,
    }).filter((type): type is string => type !== undefined),
  );

  const setShown = (document: BinderDocumentRead, shown: boolean) => {
    visibility.mutate(
      { documentType: document.document_type, shown },
      {
        onError: (error) =>
          showApiErrorToast(
            error,
            shown ? `Couldn't show ${document.name}.` : `Couldn't hide ${document.name}.`,
          ),
      },
    );
  };

  const startUpload = (document: BinderDocumentRead) => {
    setUploading(document);
    setUploadOpen(true);
  };

  const groups = visibleBinderGroups(binder.groups);
  const notNeeded = binder.not_needed;

  return (
    <>
      <section className="flex flex-col gap-3 bg-surface p-3">
        <div className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-tertiary">
            <IconFolder className="size-5 text-label" aria-hidden="true" />
          </span>
          <div className="flex min-w-0 flex-col">
            <h3 className="text-lg/6 font-semibold text-label">
              Truck {binder.truck_number} binder
            </h3>
            <p className="text-sm/5 font-medium text-label-tertiary">{binder.line}</p>
          </div>
        </div>
        <p className="max-w-[72ch] text-sm/5 font-medium text-label-secondary">
          Switch on what an officer sees when they scan the QR in the cab.{" "}
          <span className="font-semibold text-label">Paper too</span> means the state also expects
          it in the cab on paper; <span className="font-semibold text-label">Electronic OK</span>{" "}
          covers FMCSA records (49 CFR 390.32).
        </p>
      </section>

      {groups.map((group) => (
        <BinderGroupBlock
          key={group.key}
          group={group}
          canUpdate={canUpdate}
          switchingTypes={switchingTypes}
          onShownChange={setShown}
          onUpload={startUpload}
        />
      ))}

      {notNeeded.length > 0 || binder.footer ? (
        <section className="flex flex-col gap-3 bg-surface p-3">
          {notNeeded.length > 0 ? (
            <div className="flex flex-col gap-2">
              <div className="flex flex-col px-1">
                <h4 className="text-base/6 font-semibold text-label">Not needed for this truck</h4>
                {binder.not_needed_line ? (
                  <p className="text-sm/5 font-medium text-label-tertiary">
                    {binder.not_needed_line}
                  </p>
                ) : null}
              </div>
              <ul className="divide-y divide-line rounded-2xl border border-line">
                {notNeeded.map((item) => (
                  <li key={item.key} className="flex flex-col gap-0.5 p-3 sm:flex-row sm:gap-3">
                    <p className="text-sm/5 font-semibold text-label sm:w-56 sm:shrink-0">
                      {item.name}
                    </p>
                    <p className="text-sm/5 font-medium text-label-tertiary">{item.reason}</p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {binder.footer ? (
            <p className="px-1 text-sm/5 font-medium text-label-tertiary">{binder.footer}</p>
          ) : null}
        </section>
      ) : null}

      <BinderDocumentUploadDialog
        truckUuid={truckUuid}
        document={uploading}
        open={uploadOpen}
        onOpenChange={setUploadOpen}
      />
    </>
  );
}
