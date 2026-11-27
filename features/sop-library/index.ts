/**
 * SOP library feature (General › SOP library, backend handoff 20) — the
 * library grid with "New SOP", and an SOP's page (Read · History, and from
 * handoff 21 Audience · Acknowledgments; its review / retire / settings
 * actions). Read primitives, keys and `SopHtml` live in
 * `@/entities/sop`; the editor is `features/sop-editor`.
 * Import from `@/features/sop-library` only.
 */
export { SopDetailPage, SopLibraryHeaderActions, SopsTable } from "./ui";
