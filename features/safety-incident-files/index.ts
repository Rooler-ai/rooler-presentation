/**
 * Safety · crash file (incident file) and legal hold — handoff 08,
 * FRONTEND-321. One page, reached from a crash (`/safety/crashes/{uuid}/file`,
 * the crash page's Crash file tab and Linked records) or from a claim's file
 * link and the files list (`/safety/incident-files/{uuid}`). Import from
 * `@/features/safety-incident-files` only.
 */
export {
  IncidentFileView,
  type IncidentFileCrashParts,
  type IncidentFileViewProps,
} from "./ui/incident-file-view";
export type { IncidentFileSource } from "./hooks/use-incident-file-query";
export type { TemplateEditorSlot, TemplateEditorSlotProps } from "./ui/add-matter-dialog";
export { IncidentFilesBoard, IncidentFilesTable } from "./ui/list/incident-files-table";
