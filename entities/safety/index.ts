/**
 * Safety entity — what every Safety board shares (docs/tasks/safety-redesign):
 * the `safetyKeys` query-key roots the realtime handler invalidates, the tab
 * badge summary, BASIC / record-source / tone tables, points and "Not stated"
 * money formatters, company-less link prefixing, the legal-hold 409 check, the
 * blob export helper and the UI kit every Safety screen shares: board shell /
 * columns / rail, section card, summary card + strip, pill + tone dot, facts,
 * section label, BASIC dot, pagination, page intro, rail card, the record
 * pages' date labels, the write/delete error reporters, the CSV download
 * hook, the Stakeholders card (the claim page and the incident file adapt it)
 * with its party-role table, the loss-of-use helpers and the fault decision
 * (rows, card, dialog, mutation, labels) the incident file and the claim share. Import only from
 * `@/entities/safety` — except unit-testable libs, which features deep-import
 * (e.g. `@/entities/safety/lib/loss-of-use`) so vitest graphs stay hook-free.
 */
export * from "./model";
export * from "./lib";
export * from "./ui";
export { safetyKeys, type SafetyKeyRoot } from "./api";
export {
  SAFETY_RECORD_TAB_PARAM,
  useFaultDecisionMutation,
  useSafetyCsvDownload,
  useSafetyRecordTab,
  useSafetySummary,
} from "./hooks";
export { safetyKeysForAreas, useSafetyRealtime } from "./realtime";
export {
  licenseKindKey,
  useAddLearnerPermit,
  useDriverLicenseKind,
  useRemoveLearnerPermit,
  useSetDriverLicenseKind,
} from "./hooks";
export {
  TICKET_FILE_ACCEPT,
  TICKET_FILE_MAX_BYTES,
  type TicketFilePurpose,
  useTicketFileUpload,
} from "./hooks";
export {
  DOCUMENT_READ_TIMEOUT_MS,
  useDocumentReadFiles,
  useDocumentReadStep,
  useReadUploads,
  useSafetyDocumentRead,
  type DocumentReadFor,
} from "./hooks";
