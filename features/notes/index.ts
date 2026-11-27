/**
 * Notes feature — public API.
 * Import from `@/features/notes` only; avoid deep imports.
 */
export { NotesSection, type NotesSectionProps } from "./ui/notes-section";
export { NotesPanel, type NotesPanelProps } from "./ui/notes-panel";
export {
  useInfiniteNotesQuery,
  useCreateNoteMutation,
  useUpdateNoteMutation,
  useDeleteNoteMutation,
} from "@/shared/hooks/notes";
export { notesFeatureApi, notesKeys } from "@/shared/lib/notes";
