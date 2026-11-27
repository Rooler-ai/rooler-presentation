"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import { getApiErrorMessage } from "@/shared/lib/errors";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { useScopeKey } from "@/shared/tenancy";
import { useCreateNoteMutation, useUpdateNoteMutation } from "@/shared/hooks/notes";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { IconEdit02, IconMessagePlusSquare } from "@/shared/ui/icons";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { Textarea } from "@/shared/ui/components/textarea";

import { arBatchesKeys } from "../api/query-keys";

/** Matches the notes panel's default page size, so both share one cache entry. */
const NOTES_PAGE_SIZE = 10;

export interface ArBatchNoteButtonProps {
  batchUuid: string;
  /**
   * Spell the button out ("Add note") instead of the icon-only circle. The Batch history
   * list uses the icon inside its Notes cell; the batch detail toolbar uses the label.
   */
  label?: string;
  /**
   * When set, the composer edits this existing note (pencil icon) instead of appending a
   * new one (message-plus). The batch detail toolbar passes the batch's latest note so an
   * edit updates it in place rather than stacking a second note.
   */
  note?: { uuid: string; content: string } | null;
  /** Extra classes for the trigger — lets a table cell drop in the shared cell-action look. */
  className?: string;
}

/**
 * Adds — or, when passed the batch's latest `note`, edits — a note on the batch. One button
 * that reads the row: message-plus to write the first note, pencil to edit the one already
 * there, so the note on screen is the note you edit rather than the start of a second one.
 * Used in Batch history's Notes cell and in the batch detail toolbar (Figma 275:17986).
 * Opens a small composer beside itself rather than a dialog: it's one field, and a modal
 * would cost the row context being annotated. Deleting still lives only in the full notes
 * panel (`NotesSection`).
 *
 * Notes are the core notes resource (`POST/PATCH /core/notes`, `owner_type: "ar_batches"`),
 * not a batch field — the batch read just embeds them for display.
 */
export function ArBatchNoteButton({ batchUuid, label, note, className }: ArBatchNoteButtonProps) {
  const isEdit = Boolean(note);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(note?.content ?? "");
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  const noteParams = {
    ownerUuid: batchUuid,
    ownerType: "ar_batches" as const,
    limit: NOTES_PAGE_SIZE,
  };
  const createMutation = useCreateNoteMutation(noteParams);
  const updateMutation = useUpdateNoteMutation(noteParams);
  const isPending = isEdit ? updateMutation.isPending : createMutation.isPending;

  const canCreateNote = useCan(PERMISSIONS.NOTE_CREATE);
  const canUpdateNote = useCan(PERMISSIONS.NOTE_UPDATE);
  const canWriteNote = isEdit ? canUpdateNote : canCreateNote;

  const trimmed = draft.trim();
  // Nothing to save when empty, or when an edit leaves the note unchanged.
  const canSave = Boolean(trimmed) && !(isEdit && trimmed === note?.content.trim());

  // No note permission → no composer at all (the popover is nothing but the form).
  if (!canWriteNote) return null;

  const handleSave = () => {
    const callbacks = {
      onSuccess: () => {
        // The mutation only refreshes the notes list. Batch reads embed `notes`, so both
        // the list (`all`) and the batch detail (`detail` — a sibling key, not covered by
        // `all`) have to be refetched for the change to show.
        void queryClient.invalidateQueries({ queryKey: arBatchesKeys.all(scopeKey) });
        void queryClient.invalidateQueries({ queryKey: arBatchesKeys.detail(scopeKey, batchUuid) });
        setOpen(false);
      },
      onError: (error: unknown) =>
        showErrorToast(
          getApiErrorMessage(error, isEdit ? "Failed to update note" : "Failed to add note"),
        ),
    };
    if (isEdit && note) {
      updateMutation.mutate({ uuid: note.uuid, content: trimmed }, callbacks);
    } else {
      createMutation.mutate({ content: trimmed }, callbacks);
    }
  };

  const Icon = isEdit ? IconEdit02 : IconMessagePlusSquare;

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        // Reseed the composer with the note's current content (empty when adding), so a
        // dismissed draft never lingers.
        setDraft(note?.content ?? "");
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant={label ? "outline" : "ghost"}
          className={cn(
            "shrink-0 text-label",
            label
              ? "h-9 gap-1.5 rounded-[10px] px-3 text-sm font-medium shadow-none"
              : "size-8 rounded-full border border-line bg-surface-secondary p-0 hover:bg-line",
            className,
          )}
          // The label already names the button; a redundant aria-label would shadow it.
          aria-label={label ? undefined : isEdit ? "Edit note" : "Add note"}
        >
          <Icon className="size-4" aria-hidden />
          {label}
        </Button>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-72 p-3">
        <div className="flex flex-col gap-2">
          <Textarea
            autoFocus
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Write a note about this batch…"
            className="min-h-20 resize-none"
            // Enter saves; Shift+Enter keeps the newline — the composer is small enough that
            // reaching for the button on every note would be the slower path.
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                if (!isPending && canSave) handleSave();
              }
            }}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isPending}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="button" size="sm" disabled={isPending || !canSave} onClick={handleSave}>
              {isPending ? "Saving…" : "Save"}
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
