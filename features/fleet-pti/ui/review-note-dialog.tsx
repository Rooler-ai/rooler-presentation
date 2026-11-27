"use client";

import { useEffect, useState } from "react";

import { Button } from "@/shared/ui/components/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import { Spinner } from "@/shared/ui/components/spinner";
import { Textarea } from "@/shared/ui/components/textarea";

export interface ReviewNoteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Fires with the trimmed note (empty string = no note). */
  onSave: (note: string) => void;
  isSaving?: boolean;
}

/**
 * "Review note (optional)" modal (Figma 1948:153274): a 440px dialog with a
 * single note textarea, opened by the review screen's Approve / Reject
 * buttons before the verdict is posted.
 */
export function ReviewNoteDialog({
  open,
  onOpenChange,
  onSave,
  isSaving = false,
}: ReviewNoteDialogProps) {
  const [note, setNote] = useState("");

  // A fresh review starts with a clean note — don't leak the previous one.
  useEffect(() => {
    if (open) setNote("");
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="flex w-[440px] flex-col gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-[440px]"
      >
        <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-line px-4 py-3">
          <DialogTitle className="text-xl leading-8 font-medium text-label">
            Review note (optional)
          </DialogTitle>
          <DialogClose className="cursor-pointer text-base leading-5 font-medium text-status-red outline-none">
            Close
          </DialogClose>
        </div>

        <div className="p-4">
          <Textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Review note"
            className="h-[110px] resize-none rounded-[14px] border-line bg-surface p-3 text-sm font-medium text-label shadow-none placeholder:text-label-secondary"
          />
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-line p-4">
          <Button
            type="button"
            variant="outline"
            disabled={isSaving}
            onClick={() => onOpenChange(false)}
            className="h-9 w-[100px] cursor-pointer rounded-[10px] shadow-none"
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={isSaving}
            onClick={() => onSave(note.trim())}
            className="h-9 w-[100px] cursor-pointer rounded-[10px] shadow-none"
          >
            {isSaving ? <Spinner className="size-4" /> : "Save"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
