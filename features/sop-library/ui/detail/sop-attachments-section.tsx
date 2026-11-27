"use client";

import { useState } from "react";

import { sopAttachmentKindLabel, type SopAttachment, type SopDetail } from "@/entities/sop";
import {
  ConfirmDialog,
  FolderCard,
  FolderCardEmpty,
  FolderCardFileList,
  FolderCardFileRow,
  ReportingBoundary,
  folderCardDeleteActionClass,
  folderCardDownloadActionClass,
  showDeleteErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import {
  IconClockFastForward,
  IconDownload01,
  IconFile06,
  IconArrowNarrowUpRight,
  IconTrash01,
} from "@/shared/ui/icons";

import { useRemoveSopAttachmentMutation } from "../../hooks";
import { SOP_ATTACHMENTS_ANCHOR, SOP_MAX_ATTACHMENTS, canAddSopAttachment } from "../../lib";
import { AddSopAttachmentDialog } from "./add-sop-attachment-dialog";

/**
 * One attachment: its title (the kind and file name on hover), the way to
 * open it — a file's 1-hour download link, a link's address, in a new tab —
 * and, on the next version's set, Remove.
 */
function AttachmentRow({
  attachment,
  onRemove,
}: {
  attachment: SopAttachment;
  onRemove?: () => void;
}) {
  const isLink = attachment.kind === "link";
  const OpenIcon = isLink ? IconArrowNarrowUpRight : IconDownload01;
  return (
    <FolderCardFileRow
      name={
        <span
          title={[sopAttachmentKindLabel(attachment.kind), attachment.file_name]
            .filter(Boolean)
            .join(" · ")}
        >
          {attachment.title}
        </span>
      }
      actions={
        <>
          {onRemove ? (
            <button
              type="button"
              aria-label={`Remove ${attachment.title}`}
              onClick={onRemove}
              className={folderCardDeleteActionClass}
            >
              <IconTrash01 className="size-4" />
            </button>
          ) : null}
          {attachment.url ? (
            <a
              href={attachment.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${isLink ? "Open" : "Download"} ${attachment.title}`}
              className={folderCardDownloadActionClass}
            >
              <OpenIcon className="size-4" />
            </a>
          ) : null}
        </>
      }
    />
  );
}

/**
 * Attachments, under the text on the Read tab (backend handoff 22,
 * "Attachments (per version)"; Figma 7681:119843): the slides, PDFs, videos
 * and links of the version in effect, as one folder card. An editor also
 * sees the next version's set ("goes out with the next published version")
 * as a second card — "+" adds to it (up to 30), the bin removes from it.
 * Removing one a published version keeps answers 409, said as sent.
 */
export function SopAttachmentsSection({ sop }: { sop: SopDetail }) {
  const current = sop.attachments ?? [];
  const pending = sop.pending_attachments ?? [];
  const editable = sop.can_edit && sop.status !== "retired";
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<SopAttachment | null>(null);
  const remove = useRemoveSopAttachmentMutation();
  const canAdd = canAddSopAttachment(sop);

  if (current.length === 0 && !editable) return null;

  return (
    <section aria-labelledby={SOP_ATTACHMENTS_ANCHOR} className="flex flex-col gap-3">
      <h2 id={SOP_ATTACHMENTS_ANCHOR} className="scroll-mt-6 text-lg/6 font-semibold text-label">
        Attachments
      </h2>

      <FolderCard icon={IconFile06} title="Documents" count={current.length}>
        {current.length > 0 ? (
          <FolderCardFileList>
            {current.map((attachment) => (
              <AttachmentRow key={attachment.uuid} attachment={attachment} />
            ))}
          </FolderCardFileList>
        ) : (
          <FolderCardEmpty>The version in effect has no attachments.</FolderCardEmpty>
        )}
      </FolderCard>

      {editable ? (
        <div className="flex flex-col gap-1.5">
          <FolderCard
            icon={IconClockFastForward}
            title="Next version"
            count={pending.length}
            onAdd={() => setAdding(true)}
            addLabel="Add attachment"
            addDisabled={!canAdd}
            addTitle={
              canAdd ? undefined : `A version holds up to ${SOP_MAX_ATTACHMENTS} attachments.`
            }
          >
            {pending.length > 0 ? (
              <FolderCardFileList>
                {pending.map((attachment) => (
                  <AttachmentRow
                    key={attachment.uuid}
                    attachment={attachment}
                    onRemove={() => setRemoving(attachment)}
                  />
                ))}
              </FolderCardFileList>
            ) : (
              <FolderCardEmpty>No attachments for the next version.</FolderCardEmpty>
            )}
          </FolderCard>
          <p className="text-xs text-label-tertiary">
            These go out with the next published version.
            {canAdd ? "" : ` A version holds up to ${SOP_MAX_ATTACHMENTS} attachments.`}
          </p>
        </div>
      ) : null}

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open && !remove.isPending) setRemoving(null);
        }}
        title="Remove this attachment?"
        description={
          removing ? `“${removing.title}” won't go out with the next published version.` : undefined
        }
        confirmLabel="Remove"
        pendingLabel="Removing…"
        isPending={remove.isPending}
        onConfirm={() => {
          if (!removing) return;
          remove.mutate(
            { sopUuid: sop.uuid, attachmentUuid: removing.uuid },
            {
              onSuccess: () => {
                showSuccessToast("Attachment removed.");
                setRemoving(null);
              },
              onError: (error) => {
                // 409 "A published version keeps its attachments…" — said as sent.
                showDeleteErrorToast(error, "Couldn't remove the attachment.");
                setRemoving(null);
              },
            },
          );
        }}
      />
      {adding ? (
        <ReportingBoundary name="sop-add-attachment">
          <AddSopAttachmentDialog
            sop={sop}
            open
            onOpenChange={(open) => {
              if (!open) setAdding(false);
            }}
          />
        </ReportingBoundary>
      ) : null}
    </section>
  );
}
