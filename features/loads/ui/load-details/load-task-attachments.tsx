"use client";

import { useState } from "react";

import type { TaskAttachmentRead } from "@/shared/api/generated/models";
import { ConfirmDialog, FileUploadDialog } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconAttachment01, IconDownload01, IconTrash01 } from "@/shared/ui/icons";

import {
  useDeleteLoadTaskAttachmentMutation,
  useDownloadLoadTaskAttachmentMutation,
  useUploadLoadTaskAttachmentsMutation,
} from "../../hooks";

/** The API's limits: 10 files a request, 25 MB each. */
const MAX_FILES_PER_UPLOAD = 10;
const MAX_FILE_SIZE = 25 * 1024 * 1024;

const formatSize = (bytes: number): string =>
  bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/**
 * The files attached to a task (`GET /load-tasks/{uuid}` lists them): each
 * opens through its short-lived download link; `canEdit` adds upload and
 * remove (confirmed first — the stored object is gone with it). `attachments`
 * is `undefined` while only the board's copy of the task is known: the list
 * shows the count from the card until the detail lands.
 */
export function LoadTaskAttachments({
  loadUuid,
  taskUuid,
  attachments,
  count,
  canEdit,
}: {
  loadUuid: string;
  taskUuid: string;
  attachments: TaskAttachmentRead[] | undefined;
  count: number;
  canEdit: boolean;
}) {
  const upload = useUploadLoadTaskAttachmentsMutation(loadUuid);
  const remove = useDeleteLoadTaskAttachmentMutation(loadUuid);
  const download = useDownloadLoadTaskAttachmentMutation();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [toDelete, setToDelete] = useState<TaskAttachmentRead | null>(null);

  return (
    <div className="flex flex-col gap-1 px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-label-tertiary">
          Attachments{count ? ` (${count})` : ""}
        </p>
        {canEdit ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-8 rounded-lg"
            onClick={() => setUploadOpen(true)}
          >
            <IconAttachment01 className="size-4" aria-hidden />
            Attach
          </Button>
        ) : null}
      </div>
      {attachments === undefined ? (
        count ? (
          <Spinner className="size-4 text-label-tertiary" />
        ) : null
      ) : attachments.length === 0 ? (
        <p className="text-sm font-medium text-label-tertiary">No attachments</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {attachments.map((file) => (
            <li key={file.uuid} className="flex items-center gap-2 py-1.5">
              <button
                type="button"
                onClick={() => download.mutate({ taskUuid, fileUuid: file.uuid })}
                title={file.filename}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left text-sm font-medium text-label hover:underline"
              >
                <IconDownload01 className="size-4 shrink-0 text-label-secondary" aria-hidden />
                <span className="truncate">{file.filename}</span>
                <span className="shrink-0 text-label-tertiary">{formatSize(file.file_size)}</span>
              </button>
              {canEdit ? (
                <button
                  type="button"
                  aria-label={`Remove ${file.filename}`}
                  onClick={() => setToDelete(file)}
                  className="shrink-0 cursor-pointer text-label-secondary hover:text-label"
                >
                  <IconTrash01 className="size-4" aria-hidden />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <FileUploadDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        maxFiles={MAX_FILES_PER_UPLOAD}
        maxSize={MAX_FILE_SIZE}
        onUpload={async (files) => {
          await upload.mutateAsync({ taskUuid, files });
          setUploadOpen(false);
        }}
      />
      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => {
          if (!open) setToDelete(null);
        }}
        title="Remove this attachment?"
        description={`"${toDelete?.filename ?? ""}" will be deleted from the task.`}
        confirmLabel="Remove"
        pendingLabel="Removing…"
        isPending={remove.isPending}
        onConfirm={() => {
          if (!toDelete) return;
          remove.mutate(
            { taskUuid, fileUuid: toDelete.uuid },
            { onSuccess: () => setToDelete(null) },
          );
        }}
      />
    </div>
  );
}
