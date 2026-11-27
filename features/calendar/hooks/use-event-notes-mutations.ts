"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { NoteCreate, NoteUpdate } from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { useScopeKey } from "@/shared/tenancy";
import { calendarApi, calendarKeys } from "../api";

interface UpdateEventNoteInput {
  noteId: string;
  data: NoteUpdate;
}

export function useEventNotesMutations(eventId: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  // Failures are reported by the MutationCache; the callers (useEventNotesEditor)
  // decide what the user sees. The invalidation is fire-and-forget, so it carries
  // its own catch (guide §2.3).
  const invalidateNotes = () =>
    queryClient
      .invalidateQueries({ queryKey: calendarKeys.notes(scopeKey, eventId) })
      .catch((error) => logger.captureException(error, { source: "calendar/notes/invalidate" }));

  const createNoteMutation = useMutation({
    mutationKey: ["calendar-notes", "create"],
    mutationFn: (data: NoteCreate) => calendarApi.createEventNote(data),
    onSuccess: () => {
      void invalidateNotes();
    },
  });

  const updateNoteMutation = useMutation({
    mutationKey: ["calendar-notes", "update"],
    mutationFn: ({ noteId, data }: UpdateEventNoteInput) =>
      calendarApi.updateEventNote(noteId, data),
    onSuccess: () => {
      void invalidateNotes();
    },
  });

  const deleteNoteMutation = useMutation({
    mutationKey: ["calendar-notes", "delete"],
    mutationFn: (noteId: string) => calendarApi.deleteEventNote(noteId),
    onSuccess: () => {
      void invalidateNotes();
    },
  });

  return {
    createNote: createNoteMutation.mutateAsync,
    updateNote: updateNoteMutation.mutateAsync,
    deleteNote: deleteNoteMutation.mutateAsync,
    isCreating: createNoteMutation.isPending,
    isUpdating: updateNoteMutation.isPending,
    isDeleting: deleteNoteMutation.isPending,
  };
}
