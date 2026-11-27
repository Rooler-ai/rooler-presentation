/**
 * Compliance files feature — the per-file cells, dialog and hooks the
 * entity-documents widgets build on. The old folder board (`ComplianceTabs`)
 * is gone: /safety/compliance is `features/safety-compliance` now.
 * Import from `@/features/compliance` only; avoid deep imports.
 */
export {
  ComplianceFilesDialog,
  type ComplianceFilesDialogProps,
  ComplianceStatusCell,
  ComplianceDateCell,
  ComplianceNotesCell,
  type SaveComplianceFile,
} from "./ui";
export { complianceKeys } from "./api";
export { useComplianceFolderFilesQuery, usePatchComplianceFileMutation } from "./hooks";
export type { ComplianceFile } from "./model";
