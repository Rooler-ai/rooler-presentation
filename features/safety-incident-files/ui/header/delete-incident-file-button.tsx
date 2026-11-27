"use client";

import { useState } from "react";

import type { IncidentFileRead } from "@/shared/api/generated/models";
import { ConfirmDialog, showApiErrorToast, showSuccessToast, useScopedRouter } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconTrash01 } from "@/shared/ui/icons";

import { useDeleteIncidentFileMutation } from "../../hooks/use-incident-file-edit";

const HEAD_BUTTON = "h-9 gap-1.5 rounded-[10px] border-line px-3 shadow-none";

/** Where a deleted file goes back to. */
const FILES_LIST_HREF = "/safety/incident-files";

/**
 * The file header's Delete (handoff 45, BAC-569 #4) — only for a file opened
 * by mistake. Shown with claim:update (`file.can_edit`); disabled while
 * `file.can_delete` is false, `delete_blocked_reason` as its tooltip ("A crash
 * file is deleted with its crash."). Confirms, then
 * `DELETE /safety/incident-files/{uuid}`; on success it toasts and itself goes
 * back to the Incident files list (`router.replace`, so Back doesn't land on
 * the deleted file), then calls `onDeleted`. A 409's sentence is a toast, as
 * sent. Mount it in `SafetyRecordFrame`'s `actions`.
 */
export function DeleteIncidentFileButton({
  file,
  onDeleted,
}: {
  file: IncidentFileRead;
  /** After the file is deleted and the page has started back to the list. */
  onDeleted?: () => void;
}) {
  const router = useScopedRouter();
  const [open, setOpen] = useState(false);
  const remove = useDeleteIncidentFileMutation(file.uuid);

  if (!file.can_edit) return null;
  const blocked = !file.can_delete;
  const reason = file.delete_blocked_reason?.trim() || null;

  const button = (
    <Button
      type="button"
      variant="outline"
      className={HEAD_BUTTON}
      disabled={blocked}
      onClick={() => setOpen(true)}
    >
      <IconTrash01 className="size-4" aria-hidden />
      Delete
    </Button>
  );

  return (
    <>
      {blocked && reason ? (
        <Tooltip>
          {/* A disabled button takes no pointer events: the span carries the hover and focus. */}
          <TooltipTrigger asChild>
            <span
              tabIndex={0}
              aria-label={`Delete: ${reason}`}
              className="inline-flex rounded-[10px]"
            >
              {button}
            </span>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="max-w-xs">
            {reason}
          </TooltipContent>
        </Tooltip>
      ) : (
        button
      )}
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`Delete ${file.file_number ?? "this file"}?`}
        description="Only for a file opened by mistake. It leaves the Incident files list."
        confirmLabel="Delete the file"
        pendingLabel="Deleting…"
        isPending={remove.isPending}
        onConfirm={() =>
          remove.mutate(undefined, {
            onSuccess: () => {
              showSuccessToast(`Deleted ${file.file_number ?? file.title}.`);
              setOpen(false);
              router.replace(FILES_LIST_HREF);
              onDeleted?.();
            },
            onError: (error) => {
              setOpen(false);
              showApiErrorToast(error, "Couldn't delete the file.");
            },
          })
        }
      />
    </>
  );
}
