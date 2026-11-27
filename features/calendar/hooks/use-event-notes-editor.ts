"use client";

import { useState } from "react";

import { useMe } from "@/entities/user";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";
import type { CalendarEvent, EventNote } from "../model/types";
import { captureNonHttp } from "../lib/capture-non-http";
import { useEventNotesMutations } from "./use-event-notes-mutations";

/**
 * Initials for the note author's avatar fallback. Deliberately NOT the
 * `@/shared/lib/format` canon: this copy keeps EventItem's historical output
 * for one-word names ("Jo", not "J") — unify only under the D1 decision.
 */
export const getInitials = (fullName: string) => {
  const names = fullName.split(" ");
  if (names.length >= 2) {
    return (names[0]?.[0] || "") + (names[1]?.[0] || "");
  }
  return fullName.slice(0, 2).toUpperCase();
};

/**
 * State + handlers for the notes popover on a calendar event card
 * (create / edit / delete, tracked optimistically in `localNotes`).
 * Extracted verbatim from `EventItem`.
 */
export function useEventNotesEditor(event: CalendarEvent) {
  const { user } = useMe();

  // Notes state
  const [localNotes, setLocalNotes] = useState<EventNote[]>(event.notes || []);
  const [isCreating, setIsCreating] = useState(false);
  const [createContent, setCreateContent] = useState("");
  const [isSubmittingCreate, setIsSubmittingCreate] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);
  const { createNote, updateNote, deleteNote } = useEventNotesMutations(event.id);

  const handleCreateNote = async () => {
    if (!createContent.trim() || !event.id) return;

    setIsSubmittingCreate(true);
    try {
      const response = await createNote({
        owner_type: "gross_board",
        owner_uuid: event.id,
        content: createContent.trim(),
      });

      const eventNote: EventNote = {
        uuid: response.note.uuid,
        owner_type: "gross_board",
        owner_uuid: event.id,
        owner: null,
        content: response.note.content,
        created_by: {
          uuid: response.note.created_by.uuid,
          email: response.note.created_by.email,
          full_name: response.note.created_by.full_name,
          avatar_url: response.note.created_by.avatar_url ?? null,
        },
        created_at: response.note.created_at,
        updated_at: response.note.updated_at,
      };

      setLocalNotes((prev) => [eventNote, ...prev]);
      setIsCreating(false);
      setCreateContent("");
    } catch (error) {
      // Local state is only touched after the await, so nothing to roll back; the
      // editor stays open with the draft so the user can retry (F053).
      captureNonHttp(error, "calendar/notes/create");
      showApiErrorToast(error, "Could not add the note.");
    } finally {
      setIsSubmittingCreate(false);
    }
  };

  const handleEditNote = async (noteId: string) => {
    if (!editContent.trim()) return;

    setIsSubmittingEdit(true);
    try {
      const response = await updateNote({
        noteId,
        data: {
          content: editContent.trim(),
        },
      });

      const eventNote: EventNote = {
        uuid: response.note.uuid,
        owner_type: "gross_board",
        owner_uuid: event.id,
        owner: null,
        content: response.note.content,
        created_by: {
          uuid: response.note.created_by.uuid,
          email: response.note.created_by.email,
          full_name: response.note.created_by.full_name,
          avatar_url: response.note.created_by.avatar_url ?? null,
        },
        created_at: response.note.created_at,
        updated_at: response.note.updated_at,
      };

      setLocalNotes((prev) => prev.map((note) => (note.uuid === noteId ? eventNote : note)));

      setEditingNoteId(null);
      setEditContent("");
    } catch (error) {
      captureNonHttp(error, "calendar/notes/update");
      showApiErrorToast(error, "Could not save the note.");
    } finally {
      setIsSubmittingEdit(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    try {
      await deleteNote(noteId);
      setLocalNotes((prev) => prev.filter((note) => note.uuid !== noteId));
    } catch (error) {
      captureNonHttp(error, "calendar/notes/delete");
      showApiErrorToast(error, "Could not delete the note.");
    }
  };

  const startEditing = (note: EventNote) => {
    setEditingNoteId(note.uuid);
    setEditContent(note.content);
  };

  const cancelEditing = () => {
    setEditingNoteId(null);
    setEditContent("");
  };

  const isNoteOwner = (note: EventNote): boolean => {
    return user?.uuid === note.created_by.uuid;
  };

  return {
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
  };
}
