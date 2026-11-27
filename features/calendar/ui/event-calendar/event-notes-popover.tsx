"use client";

import { format } from "date-fns";
import { Check, FileText, MoreVertical, Pencil, Plus, Trash2, X } from "lucide-react";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/ui/components/avatar";
import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { Textarea } from "@/shared/ui/components/textarea";
import { IconFile06 } from "@/shared/ui/icons";

import { getInitials, useEventNotesEditor } from "../../hooks/use-event-notes-editor";
import type { CalendarEvent } from "../../model/types";

/** Where the trigger sits — the default is EventItem's top-right corner. */
const DEFAULT_TRIGGER_CLASS =
  "absolute top-1 right-1 z-10 cursor-pointer rounded p-0.5 hover:bg-white/20";

/** The week view's event-card chip (Figma 5083:95176): 24px, file glyph, in the card's flow. */
const CHIP_TRIGGER_CLASS =
  "relative inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-line bg-surface-card text-label hover:bg-surface-tertiary";

export interface EventNotesPopoverProps {
  event: CalendarEvent;
  /**
   * Placement of the trigger. It is absolutely positioned against the nearest
   * positioned ancestor, so a host that is not the event card — a spreadsheet
   * day cell — passes its own.
   */
  triggerClassName?: string;
  /** Placement of the "add the first note" trigger; defaults to `triggerClassName`. */
  addTriggerClassName?: string;
  /**
   * `corner` — yellow note / plus glyph floating over a card (default).
   * `chip` — the design-refresh bordered file chip, the same glyph whether or
   * not notes exist (a count badge says which); placement classes are its own.
   */
  appearance?: "corner" | "chip";
}

/**
 * The notes affordance on one gross-board event: a count badge when notes
 * exist, a plus when they don't, and the create / edit / delete popover behind
 * both. Renders nothing when there is neither a note to read nor the right to
 * add one.
 *
 * Lifted out of `EventItem` so the spreadsheet board can carry it too. That
 * view builds its own day cells and so had no notes at all — which is why a
 * note could be added in the default calendar and vanished in the sheet.
 */
export function EventNotesPopover({
  event,
  appearance = "corner",
  triggerClassName = appearance === "chip" ? CHIP_TRIGGER_CLASS : DEFAULT_TRIGGER_CLASS,
  addTriggerClassName = triggerClassName,
}: EventNotesPopoverProps) {
  const isChip = appearance === "chip";
  const {
    localNotes,
    isCreating,
    setIsCreating,
    createContent,
    setCreateContent,
    isSubmittingCreate,
    editingNoteId,
    editContent,
    setEditContent,
    isSubmittingEdit,
    handleCreateNote,
    handleEditNote,
    handleDeleteNote,
    startEditing,
    cancelEditing,
    isNoteOwner,
  } = useEventNotesEditor(event);
  const canCreateNote = useCan(PERMISSIONS.NOTE_CREATE);
  const canUpdateNote = useCan(PERMISSIONS.NOTE_UPDATE);
  const canDeleteNote = useCan(PERMISSIONS.NOTE_DELETE);

  return (
    <>
      {localNotes.length > 0 ? (
        <Popover>
          <PopoverTrigger asChild>
            <button
              className={triggerClassName}
              onClick={(e) => e.stopPropagation()}
              title={`${localNotes.length} note${localNotes.length > 1 ? "s" : ""}`}
            >
              {isChip ? (
                <IconFile06 className="size-3.5" />
              ) : (
                <FileText className="h-4 w-4 text-yellow-400" />
              )}
              <Badge className="absolute -top-1 -right-1 h-3 min-w-3 px-1 py-0 text-[8px] leading-none">
                {localNotes.length}
              </Badge>
            </button>
          </PopoverTrigger>
          <PopoverContent
            className="w-80 max-h-96 overflow-y-auto p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-3">
              {/* Add Note Button */}
              {!isCreating && canCreateNote && (
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full"
                  onClick={() => setIsCreating(true)}
                >
                  <Plus className="h-4 w-4" />
                  Add Note
                </Button>
              )}

              {/* Create Note Form */}
              {isCreating && (
                <div className="space-y-2 p-3 border rounded-lg">
                  <Textarea
                    placeholder="Write your note here..."
                    value={createContent}
                    onChange={(e) => setCreateContent(e.target.value)}
                    onKeyDown={(e) => e.stopPropagation()}
                    rows={3}
                    className="resize-none text-sm"
                    autoFocus
                  />
                  <div className="flex gap-2 justify-end">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setIsCreating(false);
                        setCreateContent("");
                      }}
                      disabled={isSubmittingCreate}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleCreateNote}
                      disabled={!createContent.trim() || isSubmittingCreate}
                    >
                      <Check className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              )}

              {/* Notes List */}
              <div className="space-y-3">
                {localNotes.map((note) => {
                  const isEditing = editingNoteId === note.uuid;

                  return (
                    <div key={note.uuid} className="space-y-2">
                      <div className="flex items-start gap-2">
                        <Avatar className="h-6 w-6">
                          <AvatarImage src={note.created_by.avatar_url || undefined} />
                          <AvatarFallback className="text-[10px]">
                            {getInitials(note.created_by.full_name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-medium truncate">
                                {note.created_by.full_name}
                              </p>
                              <p className="text-[10px] text-muted-foreground">
                                {format(new Date(note.created_at), "MMM d, h:mma")}
                              </p>
                            </div>
                            {isNoteOwner(note) &&
                              !isEditing &&
                              (canUpdateNote || canDeleteNote) && (
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-6 w-6">
                                      <MoreVertical className="h-3 w-3" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    {canUpdateNote ? (
                                      <DropdownMenuItem onClick={() => startEditing(note)}>
                                        <Pencil className="h-3 w-3 mr-2" />
                                        Edit
                                      </DropdownMenuItem>
                                    ) : null}
                                    {canDeleteNote ? (
                                      <DropdownMenuItem
                                        onClick={() => handleDeleteNote(note.uuid)}
                                        className="text-destructive"
                                      >
                                        <Trash2 className="h-3 w-3 mr-2" />
                                        Delete
                                      </DropdownMenuItem>
                                    ) : null}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              )}
                          </div>
                          {isEditing ? (
                            <div className="mt-2 space-y-2">
                              <Textarea
                                value={editContent}
                                onChange={(e) => setEditContent(e.target.value)}
                                onKeyDown={(e) => e.stopPropagation()}
                                rows={3}
                                className="resize-none text-sm"
                                autoFocus
                              />
                              <div className="flex gap-2 justify-end">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={cancelEditing}
                                  disabled={isSubmittingEdit}
                                >
                                  <X className="h-3 w-3" />
                                </Button>
                                <Button
                                  size="sm"
                                  onClick={() => handleEditNote(note.uuid)}
                                  disabled={!editContent.trim() || isSubmittingEdit}
                                >
                                  <Check className="h-3 w-3" />
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <p className="text-xs mt-1 whitespace-pre-wrap">{note.content}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </PopoverContent>
        </Popover>
      ) : canCreateNote ? (
        /* No notes yet: the popover is nothing but the create form, so hide it whole. */
        <Popover>
          <PopoverTrigger asChild>
            <button
              className={addTriggerClassName}
              onClick={(e) => e.stopPropagation()}
              title="Add note"
            >
              {isChip ? (
                <IconFile06 className="size-3.5" />
              ) : (
                <Plus className="h-4 w-4 text-yellow-400" />
              )}
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-80 p-3" onClick={(e) => e.stopPropagation()}>
            <div className="space-y-2">
              <Textarea
                placeholder="Write your first note..."
                value={createContent}
                onChange={(e) => setCreateContent(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                rows={3}
                className="resize-none text-sm"
                autoFocus
              />
              <div className="flex gap-2 justify-end">
                <Button
                  size="sm"
                  onClick={handleCreateNote}
                  disabled={!createContent.trim() || isSubmittingCreate}
                >
                  <Check className="h-3 w-3" />
                  {isSubmittingCreate ? "Creating..." : "Create"}
                </Button>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      ) : null}
    </>
  );
}
