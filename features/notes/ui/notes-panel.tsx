"use client";

import { useEffect, useState, type ReactNode } from "react";

import type { NoteRead as Note } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import type { NoteOwnerType } from "@/shared/lib/notes";
import { useMe } from "@/entities/user";
import {
  useCreateNoteMutation,
  useDeleteNoteMutation,
  useInfiniteNotesQuery,
  useUpdateNoteMutation,
} from "@/shared/hooks/notes";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ConfirmDialog, showApiErrorToast } from "@/shared/ui";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Textarea } from "@/shared/ui/components/textarea";
import { IconCornerUpLeft, IconDotsVertical, IconMessagePlusSquare } from "@/shared/ui/icons";

import { noteTimeAgo } from "../lib/note-time";
import { getOwnerLabel } from "../lib/owner-label";

const PAGE_SIZE = 10;

/** Primary ring marking a note on the thread rail (Figma 6559:143997; green before the palette switch). */
function ThreadDot() {
  return (
    <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-primary p-[2px]">
      <span className="size-full rounded-full bg-surface" />
    </span>
  );
}

/**
 * Solid action button of the panel. Originally green per the pre-refresh
 * Figma (`Color/green` #25a244); since the 2026-08 palette switch the brand
 * primary is blue, so this follows `--primary` like every other CTA.
 */
function AccentButton({
  children,
  onClick,
  disabled,
  className,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex h-9 items-center justify-center gap-1.5 rounded-xl bg-primary px-6 text-sm font-medium text-white hover:bg-primary/90",
        "disabled:bg-primary-disabled",
        className,
      )}
    >
      {children}
    </button>
  );
}

function AddNoteButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <AccentButton onClick={onClick}>
      <IconMessagePlusSquare className="h-4 w-4" />
      {label}
    </AccentButton>
  );
}

function NoteComposer({
  value,
  onChange,
  onSubmit,
  onCancel,
  placeholder,
  isSubmitting,
  plain,
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
  placeholder: string;
  isSubmitting: boolean;
  plain?: boolean;
}) {
  return (
    <div>
      <Textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoFocus
        className={cn(
          "min-h-[110px] resize-none rounded-[14px] border-line bg-surface p-3 text-sm font-medium text-label placeholder:text-label-secondary",
          plain && "rounded-xl bg-surface-card",
        )}
      />
      <div className="mt-2 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="h-9 w-20 rounded-[10px] border border-line bg-surface text-sm font-medium text-label hover:bg-surface-secondary disabled:opacity-50"
        >
          Cancel
        </button>
        <AccentButton
          onClick={onSubmit}
          disabled={!value.trim() || isSubmitting}
          className="w-20 px-0"
        >
          Save
        </AccentButton>
      </div>
    </div>
  );
}

function NoteCard({
  note,
  isAuthor,
  canUpdate,
  canDelete,
  onEdit,
  onDelete,
  onReply,
  plain,
}: {
  note: Note;
  isAuthor: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onReply?: () => void;
  plain?: boolean;
}) {
  const showMenu = isAuthor && (canUpdate || canDelete);
  return (
    <div
      className={cn(
        "rounded-[10px] border border-line bg-surface p-2",
        plain && "rounded-xl bg-surface-card",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 flex-1 truncate text-base leading-5 font-medium text-label">
          {note.created_by.full_name}
        </p>
        {showMenu ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Open note actions"
                className="flex size-6 shrink-0 items-center justify-center rounded-[8px] border border-line bg-surface text-label"
              >
                <IconDotsVertical className="h-3.5 w-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {canUpdate ? <DropdownMenuItem onClick={onEdit}>Edit</DropdownMenuItem> : null}
              {canDelete ? <DropdownMenuItem onClick={onDelete}>Delete</DropdownMenuItem> : null}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>

      <p className="mt-0.5 text-sm leading-5 font-medium whitespace-pre-wrap text-label-secondary">
        {note.content}
      </p>

      {note.files?.length ? (
        <ul className="mt-1 space-y-0.5">
          {note.files.map((file) => (
            <li key={file.uuid}>
              <a
                href={file.path}
                target="_blank"
                rel="noopener noreferrer"
                className="block truncate text-xs font-medium text-accent-blue hover:underline"
              >
                {file.original_filename}
              </a>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-1 flex items-center justify-between gap-2">
        <span className="text-sm leading-5 text-label-tertiary">
          {noteTimeAgo(note.created_at)}
        </span>
        {onReply ? (
          <button
            type="button"
            onClick={onReply}
            className="flex shrink-0 items-center gap-1 text-sm font-medium text-primary hover:opacity-80"
          >
            <IconCornerUpLeft className="h-3.5 w-3.5" />
            Reply
          </button>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Thread entry (Figma 489:13711). Root and replies share one rail column; a
 * reply is offset by a short horizontal stub rather than by indenting its dot.
 * A root note with no replies renders bare — the rail only appears once a
 * thread exists (Figma 489:13805).
 */
function ThreadRow({
  variant,
  isLast,
  children,
}: {
  variant: "bare" | "root" | "reply";
  isLast?: boolean;
  children: ReactNode;
}) {
  if (variant === "bare") return <>{children}</>;
  return (
    <div className="flex items-stretch gap-1">
      {/* Dot is centred on its row like the activity rail; the segments keep a
          2px gap on both ends and stretch across the card's bottom padding so
          the connector stays unbroken between rows. */}
      <div className="flex w-4 shrink-0 flex-col items-center gap-0.5">
        <span
          className={cn("w-0.5 flex-1 bg-primary", variant === "root" && "invisible")}
          aria-hidden
        />
        <ThreadDot />
        <span className={cn("w-0.5 flex-1 bg-primary", isLast && "invisible")} aria-hidden />
      </div>
      {variant === "reply" ? (
        <span className="h-0.5 w-3 shrink-0 self-center bg-primary" aria-hidden />
      ) : null}
      <div className={cn("min-w-0 flex-1 pb-2", variant === "root" && "ml-1")}>{children}</div>
    </div>
  );
}

export interface NotesPanelProps {
  ownerUuid: string;
  ownerType: NoteOwnerType;
  /** Hide the built-in bottom-bar CTA — an external footer owns "Add note". */
  hideAddButton?: boolean;
  /** Controlled create-composer state (for an external "Add note" button). */
  isCreating?: boolean;
  onIsCreatingChange?: (open: boolean) => void;
  /** Reports whether ANY composer (create / reply / edit) is open. */
  onComposerOpenChange?: (open: boolean) => void;
  /**
   * Frameless — the host draws the box (the `NotesRailCard boxed` 16px box,
   * Figma 6559:143993): no grey container of its own, the cards and the
   * composer grey on the host's white, the CTA right-aligned with no rule
   * above, and the panel runs the host's height.
   */
  plain?: boolean;
}

/** Design-refresh notes panel for detail-page sidebars (Figma 414:12663 / 489:12866). */
export function NotesPanel({
  ownerUuid,
  ownerType,
  hideAddButton,
  isCreating: isCreatingProp,
  onIsCreatingChange,
  onComposerOpenChange,
  plain = false,
}: NotesPanelProps) {
  const { user } = useMe();
  const canRead = useCan(PERMISSIONS.NOTE_READ);
  const canCreate = useCan(PERMISSIONS.NOTE_CREATE);
  const canUpdate = useCan(PERMISSIONS.NOTE_UPDATE);
  const canDelete = useCan(PERMISSIONS.NOTE_DELETE);
  const notesQuery = useInfiniteNotesQuery({
    ownerUuid,
    ownerType,
    limit: PAGE_SIZE,
    enabled: canRead,
  });
  const notes = notesQuery.data?.notes ?? [];

  const [isCreatingState, setIsCreatingState] = useState(false);
  const isCreating = isCreatingProp ?? isCreatingState;
  const setIsCreating = (open: boolean) => {
    setIsCreatingState(open);
    onIsCreatingChange?.(open);
  };
  const [createContent, setCreateContent] = useState("");
  const [replyToNoteId, setReplyToNoteId] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState("");
  const [editNoteId, setEditNoteId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [deleteNoteId, setDeleteNoteId] = useState<string | null>(null);

  const ownerLabel = getOwnerLabel(ownerType);
  const createMutation = useCreateNoteMutation({ ownerUuid, ownerType, limit: PAGE_SIZE });
  const updateMutation = useUpdateNoteMutation({ ownerUuid, ownerType, limit: PAGE_SIZE });
  const deleteMutation = useDeleteNoteMutation({ ownerUuid, ownerType, limit: PAGE_SIZE });

  const rootNotes = notes.filter((n) => !n.parent_note_uuid);
  const repliesMap = new Map<string, Note[]>();
  for (const note of notes) {
    if (!note.parent_note_uuid) continue;
    const bucket = repliesMap.get(note.parent_note_uuid) ?? [];
    bucket.push(note);
    repliesMap.set(note.parent_note_uuid, bucket);
  }

  /* Only one composer is open at a time — the design has a single input slot. */
  const closeComposers = () => {
    setIsCreating(false);
    setCreateContent("");
    setReplyToNoteId(null);
    setReplyContent("");
    setEditNoteId(null);
    setEditContent("");
  };

  const startCreating = () => {
    closeComposers();
    setIsCreating(true);
  };

  const startReplying = (noteUuid: string) => {
    closeComposers();
    setReplyToNoteId(noteUuid);
  };

  const startEditing = (note: Note) => {
    closeComposers();
    setEditNoteId(note.uuid);
    setEditContent(note.content);
  };

  // The note mutation hooks carry no onError: the composer keeps its text on a
  // failure and the toast is decided here; the interceptor / MutationCache
  // already reported the request (F020).
  const handleCreate = async () => {
    if (!createContent.trim() || createMutation.isPending) return;
    try {
      await createMutation.mutateAsync({ content: createContent.trim() });
      closeComposers();
    } catch (error) {
      showApiErrorToast(error, "Could not add the note.");
    }
  };

  const handleReply = async () => {
    if (!replyContent.trim() || !replyToNoteId || createMutation.isPending) return;
    try {
      await createMutation.mutateAsync({
        content: replyContent.trim(),
        parent_note_uuid: replyToNoteId,
      });
      closeComposers();
    } catch (error) {
      showApiErrorToast(error, "Could not post the reply.");
    }
  };

  const handleSaveEdit = async () => {
    if (!editNoteId || !editContent.trim() || updateMutation.isPending) return;
    try {
      await updateMutation.mutateAsync({ uuid: editNoteId, content: editContent.trim() });
      closeComposers();
    } catch (error) {
      showApiErrorToast(error, "Could not save the note.");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteNoteId || deleteMutation.isPending) return;
    try {
      await deleteMutation.mutateAsync(deleteNoteId);
      setDeleteNoteId(null);
    } catch (error) {
      showApiErrorToast(error, "Could not delete the note.");
    }
  };

  const isComposerOpen = isCreating || Boolean(replyToNoteId) || Boolean(editNoteId);

  useEffect(() => {
    onComposerOpenChange?.(isComposerOpen);
  }, [isComposerOpen, onComposerOpenChange]);

  const deleteDialog = (
    <ConfirmDialog
      open={Boolean(deleteNoteId)}
      onOpenChange={(v) => (!v ? setDeleteNoteId(null) : null)}
      title="Delete note?"
      description="This will permanently delete the note. This action can't be undone."
      variant="default"
      onConfirm={() => {
        void handleConfirmDelete();
        setDeleteNoteId(null);
      }}
    />
  );

  if (!canRead) {
    return (
      <div
        className={cn(
          "p-6 text-center text-sm text-label-secondary",
          !plain && "rounded-xl border border-line bg-surface-card",
        )}
      >
        You don&apos;t have access to notes.
      </div>
    );
  }

  if (notesQuery.isLoading) {
    return (
      <div
        className={cn(
          "flex flex-col gap-2",
          !plain && "rounded-xl border border-line bg-surface-card p-3",
        )}
      >
        <Skeleton className="h-[86px] w-full rounded-[10px]" />
        <Skeleton className="h-[86px] w-full rounded-[10px]" />
      </div>
    );
  }

  if (notesQuery.isError) {
    return (
      <div
        className={cn(
          "p-6 text-center text-sm text-label-secondary",
          !plain && "rounded-xl border border-line bg-surface-card",
        )}
      >
        Failed to load notes.
      </div>
    );
  }

  /* Empty state: the CTA sits in the middle, so there is no bottom bar. */
  if (rootNotes.length === 0 && !isCreating) {
    return (
      <div
        className={cn(
          "flex min-h-[280px] flex-col items-center justify-center gap-6 px-6 py-10 text-center",
          plain ? "flex-1" : "rounded-xl border border-line bg-surface-card",
        )}
      >
        <div className="flex flex-col gap-1.5">
          <p className="text-lg leading-6 font-semibold text-label">No notes yet</p>
          <p className="text-sm leading-[18px] text-label-secondary">
            Add the first note to keep track of updates for this {ownerLabel}.
          </p>
        </div>
        {canCreate ? <AddNoteButton label="Add note" onClick={startCreating} /> : null}
        {deleteDialog}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex flex-col",
        plain ? "min-h-0 flex-1" : "min-h-[280px] rounded-xl border border-line bg-surface-card",
      )}
    >
      <div className={cn("min-h-0 flex-1 space-y-3 overflow-y-auto", !plain && "p-3")}>
        {isCreating ? (
          <NoteComposer
            plain={plain}
            value={createContent}
            onChange={setCreateContent}
            onSubmit={handleCreate}
            onCancel={closeComposers}
            placeholder={`Write a note about this ${ownerLabel}...`}
            isSubmitting={createMutation.isPending}
          />
        ) : null}

        {rootNotes.map((note) => {
          const replies = repliesMap.get(note.uuid) ?? [];
          const isReplying = replyToNoteId === note.uuid;
          const hasThread = replies.length > 0 || isReplying;

          return (
            <div key={note.uuid} className="flex flex-col">
              <ThreadRow variant={hasThread ? "root" : "bare"}>
                {editNoteId === note.uuid ? (
                  <NoteComposer
                    plain={plain}
                    value={editContent}
                    onChange={setEditContent}
                    onSubmit={handleSaveEdit}
                    onCancel={closeComposers}
                    placeholder="Edit note..."
                    isSubmitting={updateMutation.isPending}
                  />
                ) : (
                  <NoteCard
                    plain={plain}
                    note={note}
                    isAuthor={Boolean(user?.uuid && note.created_by.uuid === user.uuid)}
                    canUpdate={canUpdate}
                    canDelete={canDelete}
                    onEdit={() => startEditing(note)}
                    onDelete={() => setDeleteNoteId(note.uuid)}
                    onReply={
                      canCreate
                        ? () => (isReplying ? closeComposers() : startReplying(note.uuid))
                        : undefined
                    }
                  />
                )}
              </ThreadRow>

              {replies.map((reply, replyIndex) => (
                <ThreadRow
                  key={reply.uuid}
                  variant="reply"
                  isLast={!isReplying && replyIndex === replies.length - 1}
                >
                  {editNoteId === reply.uuid ? (
                    <NoteComposer
                      plain={plain}
                      value={editContent}
                      onChange={setEditContent}
                      onSubmit={handleSaveEdit}
                      onCancel={closeComposers}
                      placeholder="Edit reply..."
                      isSubmitting={updateMutation.isPending}
                    />
                  ) : (
                    <NoteCard
                      plain={plain}
                      note={reply}
                      isAuthor={Boolean(user?.uuid && reply.created_by.uuid === user.uuid)}
                      canUpdate={canUpdate}
                      canDelete={canDelete}
                      onEdit={() => startEditing(reply)}
                      onDelete={() => setDeleteNoteId(reply.uuid)}
                    />
                  )}
                </ThreadRow>
              ))}

              {isReplying ? (
                <ThreadRow variant="reply" isLast>
                  <NoteComposer
                    plain={plain}
                    value={replyContent}
                    onChange={setReplyContent}
                    onSubmit={handleReply}
                    onCancel={closeComposers}
                    placeholder="Add reply note.."
                    isSubmitting={createMutation.isPending}
                  />
                </ThreadRow>
              ) : null}
            </div>
          );
        })}

        {notesQuery.hasNextPage ? (
          <button
            type="button"
            onClick={() => void notesQuery.fetchNextPage()}
            disabled={notesQuery.isFetchingNextPage}
            className="w-full py-1 text-center text-xs font-medium text-label-secondary hover:text-label disabled:opacity-50"
          >
            {notesQuery.isFetchingNextPage ? "Loading..." : "Load more"}
          </button>
        ) : null}
      </div>

      {/* The single input slot replaces the CTA — no button while composing. */}
      {!isComposerOpen && !hideAddButton && canCreate ? (
        <div className={cn("flex justify-end", plain ? "pt-3" : "border-t border-line p-3")}>
          <AddNoteButton label="Add new note" onClick={startCreating} />
        </div>
      ) : null}

      {deleteDialog}
    </div>
  );
}
