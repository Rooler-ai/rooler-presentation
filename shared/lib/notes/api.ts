import {
  notesListNotes,
  notesCreateNote,
  notesUpdateNote,
  notesDeleteNote,
} from "@/shared/api/generated/notes/notes";
import type {
  NoteCreate,
  NoteListResponse,
  NoteUpdate,
  NotesListNotesParams,
} from "@/shared/api/generated/models";

export const notesFeatureApi = {
  list: (params: NotesListNotesParams): Promise<NoteListResponse> =>
    notesListNotes(params),
  create: (data: NoteCreate) => notesCreateNote(data),
  update: (uuid: string, data: NoteUpdate) => notesUpdateNote(uuid, data),
  delete: (uuid: string) => notesDeleteNote(uuid),
};
