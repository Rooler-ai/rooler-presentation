"use client";

import { useState } from "react";
import Image from "next/image";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/ui/components/empty";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { ConfirmDialog, showApiErrorToast } from "@/shared/ui";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Textarea } from "@/shared/ui/components/textarea";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import {
  Check,
  Download,
  FileIcon,
  MessageSquarePlus,
  MoreVertical,
  Pencil,
  Reply,
  Trash2,
  X,
} from "lucide-react";
import type { FileRead as NoteFile, NoteRead as Note } from "@/shared/api/generated/models";
import type { NoteOwnerType } from "@/shared/lib/notes";
import { useMe } from "@/entities/user";
import {
  useCreateNoteMutation,
  useDeleteNoteMutation,
  useInfiniteNotesQuery,
  useUpdateNoteMutation,
} from "@/shared/hooks/notes";
import { noteTimeAgo } from "../lib/note-time";
import { getOwnerLabel } from "../lib/owner-label";

export interface NotesSectionProps {
  ownerUuid: string;
  ownerType: NoteOwnerType;
  /** Hide the built-in "Add Note" toggle — the host drives creation (e.g. a modal footer). */
  hideAddButton?: boolean;
  /** Controlled composing state. When set, the host owns opening/closing the composer. */
  isCreating?: boolean;
  onIsCreatingChange?: (creating: boolean) => void;
}

const getInitials = (fullName: string) => {
  const names = fullName.trim().split(" ");
  if (names.length >= 2) return (names[0]?.[0] || "") + (names[1]?.[0] || "");
  return fullName.slice(0, 2).toUpperCase();
};

function UserAvatar({
  fullName,
  avatarUrl,
  size = "sm",
}: {
  fullName: string;
  avatarUrl: string | null;
  size?: "sm" | "xs";
}) {
  const cls = size === "xs" ? "size-5 text-[9px]" : "size-6 text-[10px]";
  const px = size === "xs" ? 20 : 24;
  if (avatarUrl) {
    return (
      <Image
        src={avatarUrl}
        alt={fullName}
        width={px}
        height={px}
        className={`${cls} rounded-full object-cover shrink-0`}
        unoptimized
      />
    );
  }

  return (
    <div
      className={`flex ${cls} items-center justify-center rounded-full bg-primary text-primary-foreground font-semibold shrink-0`}
    >
      {getInitials(fullName)}
    </div>
  );
}

function NoteFileAttachment({ file }: { file: NoteFile }) {
  const isImage = file.content_type.startsWith("image/");

  if (isImage) {
    return (
      <a
        href={file.path}
        target="_blank"
        rel="noopener noreferrer"
        className="block"
        tabIndex={0}
        aria-label={`Open image ${file.original_filename}`}
      >
        <Image
          src={file.path}
          alt={file.original_filename}
          width={320}
          height={160}
          className="max-h-40 rounded-md border object-cover"
          unoptimized
        />
        <span className="text-xs text-muted-foreground mt-0.5 block">{file.original_filename}</span>
      </a>
    );
  }

  return (
    <a
      href={file.path}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted/50 transition-colors"
      tabIndex={0}
      aria-label={`Download ${file.original_filename}`}
    >
      <FileIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
      <span className="flex-1 truncate">{file.original_filename}</span>
      <span className="text-xs text-muted-foreground shrink-0">{file.file_size_formatted}</span>
      <Download className="h-3 w-3 shrink-0 text-muted-foreground" />
    </a>
  );
}

function NoteForm({
  value,
  onChange,
  onSubmit,
  onCancel,
  placeholder,
  submitLabel,
  submittingLabel,
  isSubmitting,
  rows = 4,
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
  placeholder: string;
  submitLabel: string;
  submittingLabel: string;
  isSubmitting: boolean;
  rows?: number;
}) {
  return (
    <>
      <Textarea
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={rows}
        className="resize-none mb-3 text-sm"
        autoFocus
      />
      <div className="flex gap-2 justify-end">
        <Button variant="outline" size="sm" onClick={onCancel} disabled={isSubmitting}>
          <X className="h-4 w-4" />
          Cancel
        </Button>
        <Button size="sm" onClick={onSubmit} disabled={!value.trim() || isSubmitting}>
          <Check className="h-4 w-4" />
          {isSubmitting ? submittingLabel : submitLabel}
        </Button>
      </div>
    </>
  );
}

function NoteActionsMenu({
  isAuthor,
  canUpdate,
  canDelete,
  onEdit,
  onDelete,
}: {
  isAuthor: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  if (!isAuthor || (!canUpdate && !canDelete)) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0"
          aria-label="Open note actions"
        >
          <MoreVertical className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {canUpdate ? (
          <DropdownMenuItem onClick={onEdit}>
            <Pencil className="h-4 w-4" />
            Edit
          </DropdownMenuItem>
        ) : null}
        {canDelete ? (
          <DropdownMenuItem onClick={onDelete}>
            <Trash2 className="h-4 w-4" />
            Delete
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function NotesSection({
  ownerUuid,
  ownerType,
  hideAddButton = false,
  isCreating: isCreatingProp,
  onIsCreatingChange,
}: NotesSectionProps) {
  const { user } = useMe();
  const canRead = useCan(PERMISSIONS.NOTE_READ);
  const canCreate = useCan(PERMISSIONS.NOTE_CREATE);
  const canUpdate = useCan(PERMISSIONS.NOTE_UPDATE);
  const canDelete = useCan(PERMISSIONS.NOTE_DELETE);
  const limit = 10;
  const notesQuery = useInfiniteNotesQuery({ ownerUuid, ownerType, limit, enabled: canRead });
  const notes = notesQuery.data?.notes ?? [];
  const hasMore = Boolean(notesQuery.hasNextPage);
  const isLoading = notesQuery.isLoading;
  const isLoadingMore = notesQuery.isFetchingNextPage;

  // Composing state is controlled when the host passes `isCreating` (modal footer
  // owns the Add/Cancel affordance); otherwise it's local to the built-in button.
  const [internalCreating, setInternalCreating] = useState(false);
  const isCreating = isCreatingProp ?? internalCreating;
  const setIsCreating = (value: boolean) => {
    onIsCreatingChange?.(value);
    if (isCreatingProp === undefined) setInternalCreating(value);
  };
  const [createContent, setCreateContent] = useState("");

  const [replyToNoteId, setReplyToNoteId] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState("");

  const [editNoteId, setEditNoteId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");

  const [deleteNoteId, setDeleteNoteId] = useState<string | null>(null);

  const ownerLabel = getOwnerLabel(ownerType);

  const createMutation = useCreateNoteMutation({ ownerUuid, ownerType, limit });
  const updateMutation = useUpdateNoteMutation({ ownerUuid, ownerType, limit });
  const deleteMutation = useDeleteNoteMutation({ ownerUuid, ownerType, limit });

  const isSubmittingCreate = createMutation.isPending;
  const isSubmittingReply = createMutation.isPending;
  const isSubmittingEdit = updateMutation.isPending;
  const isDeleting = deleteMutation.isPending;

  const rootNotes = notes.filter((n) => !n.parent_note_uuid);
  const repliesMap = new Map<string, Note[]>();
  notes.forEach((n) => {
    if (n.parent_note_uuid) {
      const arr = repliesMap.get(n.parent_note_uuid) ?? [];
      arr.push(n);
      repliesMap.set(n.parent_note_uuid, arr);
    }
  });

  const handleLoadMore = () => {
    if (!hasMore || isLoadingMore) return;
    void notesQuery.fetchNextPage();
  };

  const handleCancelAllEdits = () => {
    setIsCreating(false);
    setCreateContent("");
    setReplyToNoteId(null);
    setReplyContent("");
    setEditNoteId(null);
    setEditContent("");
  };

  // The note mutation hooks carry no onError: the composer keeps its text on a
  // failure and the toast is decided here; the interceptor / MutationCache
  // already reported the request (F020).
  const handleCreate = async () => {
    if (!createContent.trim() || isSubmittingCreate) return;
    try {
      await createMutation.mutateAsync({ content: createContent.trim() });
      setCreateContent("");
      setIsCreating(false);
    } catch (error) {
      showApiErrorToast(error, "Could not add the note.");
    }
  };

  const handleReply = async () => {
    if (!replyContent.trim() || !replyToNoteId || isSubmittingReply) return;
    try {
      await createMutation.mutateAsync({
        content: replyContent.trim(),
        parent_note_uuid: replyToNoteId,
      });
      setReplyContent("");
      setReplyToNoteId(null);
    } catch (error) {
      showApiErrorToast(error, "Could not post the reply.");
    }
  };

  const handleStartEdit = (note: Note) => {
    setEditNoteId(note.uuid);
    setEditContent(note.content);
    setReplyToNoteId(null);
    setReplyContent("");
    setIsCreating(false);
    setCreateContent("");
  };

  const handleSaveEdit = async () => {
    if (!editNoteId || !editContent.trim() || isSubmittingEdit) return;
    try {
      await updateMutation.mutateAsync({ uuid: editNoteId, content: editContent.trim() });
      setEditNoteId(null);
      setEditContent("");
    } catch (error) {
      showApiErrorToast(error, "Could not save the note.");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteNoteId || isDeleting) return;
    try {
      await deleteMutation.mutateAsync(deleteNoteId);
      setDeleteNoteId(null);
    } catch (error) {
      showApiErrorToast(error, "Could not delete the note.");
    }
  };

  if (!canRead) {
    return (
      <div className="text-sm text-muted-foreground">You don&apos;t have access to notes.</div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Add Note button — hidden while composing, or when the host drives creation. */}
      {!isCreating && !hideAddButton && canCreate && (
        <div className="flex justify-end">
          <Button size="sm" onClick={() => setIsCreating(true)}>
            <MessageSquarePlus className="h-4 w-4" />
            Add Note
          </Button>
        </div>
      )}

      {/* Create form */}
      {isCreating && (
        <NoteForm
          value={createContent}
          onChange={setCreateContent}
          onSubmit={handleCreate}
          onCancel={handleCancelAllEdits}
          placeholder={`Write a note about this ${ownerLabel}...`}
          submitLabel="Create"
          submittingLabel="Creating..."
          isSubmitting={isSubmittingCreate}
        />
      )}

      {/* Empty / error */}
      {notesQuery.isError ? (
        <div className="text-sm text-muted-foreground">Failed to load notes.</div>
      ) : rootNotes.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>No notes yet</EmptyTitle>
            <EmptyDescription>
              Add the first note to keep track of updates for this {ownerLabel}.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyMedia />
          <EmptyContent />
        </Empty>
      ) : (
        <div>
          {rootNotes.map((note, noteIndex) => {
            const replies = repliesMap.get(note.uuid) ?? [];
            const isAuthor = Boolean(user?.uuid && note.created_by.uuid === user.uuid);
            const isEditing = editNoteId === note.uuid;
            const isReplying = replyToNoteId === note.uuid;

            const isLastRootNote = noteIndex === rootNotes.length - 1;
            const hasNextRoot = !isLastRootNote;
            const showLine = hasNextRoot;

            return (
              <div key={note.uuid} className="flex gap-2">
                {/* Left column: avatar + thread line */}
                <div className="flex flex-col items-center w-5 shrink-0">
                  <UserAvatar
                    fullName={note.created_by.full_name}
                    avatarUrl={note.created_by.avatar_url ?? null}
                    size="xs"
                  />
                  {showLine && <div className="w-0.5 flex-1 bg-primary/50 mt-1" />}
                </div>

                {/* Right column */}
                <div className={`flex-1 min-w-0 ${hasNextRoot ? "pb-4" : "pb-1"}`}>
                  {/* "name created a note" */}
                  <div className="flex items-center gap-2 mb-1.5 -mt-0.5">
                    <span className="text-sm min-w-0 flex-1 truncate">
                      <span className="font-semibold">{note.created_by.full_name}</span>{" "}
                      <span className="text-muted-foreground">created a note</span>
                    </span>
                    <NoteActionsMenu
                      isAuthor={isAuthor}
                      canUpdate={canUpdate}
                      canDelete={canDelete}
                      onEdit={() => handleStartEdit(note)}
                      onDelete={() => setDeleteNoteId(note.uuid)}
                    />
                  </div>

                  {/* Note card */}
                  <div className="rounded-md border border-border bg-card overflow-hidden">
                    <div className="px-4 pt-3">
                      {isEditing ? (
                        <NoteForm
                          value={editContent}
                          onChange={setEditContent}
                          onSubmit={handleSaveEdit}
                          onCancel={() => {
                            setEditNoteId(null);
                            setEditContent("");
                          }}
                          placeholder="Edit note..."
                          submitLabel="Save"
                          submittingLabel="Saving..."
                          isSubmitting={isSubmittingEdit}
                          rows={3}
                        />
                      ) : (
                        <p className="text-sm whitespace-pre-wrap">{note.content}</p>
                      )}
                    </div>

                    {note.files?.length ? (
                      <div className="px-4 pt-2 space-y-2">
                        {note.files.map((file) => (
                          <NoteFileAttachment key={file.uuid} file={file} />
                        ))}
                      </div>
                    ) : null}

                    {!isEditing && (
                      <div className="px-4 py-2 flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">
                          {noteTimeAgo(note.created_at)}
                        </span>
                        {canCreate ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                            onClick={() =>
                              isReplying ? setReplyToNoteId(null) : setReplyToNoteId(note.uuid)
                            }
                          >
                            <Reply className="h-3.5 w-3.5" />
                            Reply
                          </Button>
                        ) : null}
                      </div>
                    )}
                    {/* Replies + Reply form */}
                    {(replies.length > 0 || isReplying) && (
                      <div className="px-4 py-3">
                        <div className="relative">
                          <div className="absolute left-0 top-0 bottom-0 w-0.5 bg-muted-foreground/25 rounded-full" />
                          <div className="pl-3 space-y-3">
                            {replies.map((reply) => {
                              const isReplyAuthor = Boolean(
                                user?.uuid && reply.created_by.uuid === user.uuid,
                              );
                              const isReplyEditing = editNoteId === reply.uuid;

                              return (
                                <div key={reply.uuid} className="flex gap-2">
                                  <UserAvatar
                                    fullName={reply.created_by.full_name}
                                    avatarUrl={reply.created_by.avatar_url ?? null}
                                    size="xs"
                                  />
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1 -mt-0.5">
                                      <span className="text-sm font-semibold flex-1 truncate min-w-0">
                                        {reply.created_by.full_name}
                                      </span>
                                      <NoteActionsMenu
                                        isAuthor={isReplyAuthor}
                                        canUpdate={canUpdate}
                                        canDelete={canDelete}
                                        onEdit={() => handleStartEdit(reply)}
                                        onDelete={() => setDeleteNoteId(reply.uuid)}
                                      />
                                    </div>

                                    {isReplyEditing ? (
                                      <NoteForm
                                        value={editContent}
                                        onChange={setEditContent}
                                        onSubmit={handleSaveEdit}
                                        onCancel={() => {
                                          setEditNoteId(null);
                                          setEditContent("");
                                        }}
                                        placeholder="Edit reply..."
                                        submitLabel="Save"
                                        submittingLabel="Saving..."
                                        isSubmitting={isSubmittingEdit}
                                        rows={2}
                                      />
                                    ) : (
                                      <>
                                        <p className="text-sm whitespace-pre-wrap">
                                          {reply.content}
                                        </p>
                                        {reply.files?.length ? (
                                          <div className="mt-2 space-y-2">
                                            {reply.files.map((file) => (
                                              <NoteFileAttachment key={file.uuid} file={file} />
                                            ))}
                                          </div>
                                        ) : null}
                                        <p className="text-xs text-muted-foreground mt-1">
                                          {noteTimeAgo(reply.created_at)}
                                        </p>
                                      </>
                                    )}
                                  </div>
                                </div>
                              );
                            })}

                            {isReplying && (
                              <NoteForm
                                value={replyContent}
                                onChange={setReplyContent}
                                onSubmit={handleReply}
                                onCancel={() => {
                                  setReplyToNoteId(null);
                                  setReplyContent("");
                                }}
                                placeholder="Write a reply..."
                                submitLabel="Reply"
                                submittingLabel="Replying..."
                                isSubmitting={isSubmittingReply}
                                rows={2}
                              />
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Load more */}
      {rootNotes.length > 0 ? (
        <div className="flex justify-center">
          <Button
            variant="outline"
            size="sm"
            onClick={handleLoadMore}
            disabled={!hasMore || isLoadingMore}
          >
            {isLoadingMore ? "Loading..." : hasMore ? "Load more" : "No more"}
          </Button>
        </div>
      ) : null}

      {/* Delete dialog */}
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
    </div>
  );
}
