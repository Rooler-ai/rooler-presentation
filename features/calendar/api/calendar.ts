import type {
  GrossBoardEventRead,
  GrossBoardEventUpdate,
  NoteCreate,
  NoteCreateResponse,
  NoteDeleteResponse,
  NoteUpdate,
  NoteUpdateResponse,
} from "@/shared/api/generated/models";
import {
  grossBoardsUpdateExistingGrossBoardEvent,
  grossBoardsDeleteExistingGrossBoardEvent,
} from "@/shared/api/generated/gross-boards/gross-boards";
import {
  notesCreateNote,
  notesUpdateNote,
  notesDeleteNote,
} from "@/shared/api/generated/notes/notes";

export type CalendarEventResponse = GrossBoardEventRead;
export type UpdateCalendarEventRequest = GrossBoardEventUpdate;

async function updateGrossBoardEvent(
  eventId: string,
  data: UpdateCalendarEventRequest,
): Promise<CalendarEventResponse> {
  return grossBoardsUpdateExistingGrossBoardEvent(eventId, data as never) as unknown as Promise<CalendarEventResponse>;
}

async function deleteGrossBoardEvent(eventId: string): Promise<void> {
  await grossBoardsDeleteExistingGrossBoardEvent(eventId);
}

async function createEventNote(
  data: NoteCreate,
): Promise<NoteCreateResponse> {
  return notesCreateNote(data);
}

async function updateEventNote(
  noteId: string,
  data: NoteUpdate,
): Promise<NoteUpdateResponse> {
  return notesUpdateNote(noteId, data);
}

async function deleteEventNote(noteId: string): Promise<NoteDeleteResponse> {
  return notesDeleteNote(noteId);
}

export const calendarApi = {
  updateGrossBoardEvent,
  deleteGrossBoardEvent,
  createEventNote,
  updateEventNote,
  deleteEventNote,
};
