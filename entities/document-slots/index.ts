/**
 * Document slots: a truck's or a trailer's Documents tab over
 * `/{trucks|trailers}/{uuid}/document-slots` (`docs/guides/fleet/09-document-slots.md`):
 * the data (query, writes, the reading poll), the slot / file mappings and the
 * fleet-channel refresh. The UI is `@/widgets/document-slots-tab`.
 */
export { documentSlotsKeys } from "./api/query-keys";
export {
  documentOwnerNoun,
  documentOwnerUpdatePermission,
  type DocumentSlotsOwner,
} from "./model/owner";
export {
  isReadingDocumentDates,
  useAssignDocumentMutation,
  useDeleteDocumentFileMutation,
  useDocumentSlotsQuery,
  useReadDocumentAgainMutation,
  useUpdateDocumentDatesMutation,
  useUploadDocumentMutation,
  type DocumentUploadBody,
} from "./hooks/use-document-slots";
export {
  canReadSlotAgain,
  documentGroupTitle,
  documentSlotGroups,
  documentSlotPill,
  documentSlotSubline,
  documentsOnFileSummary,
  isSlotDatesToCheck,
  isSlotOnFile,
  isSlotReading,
  isSlotReadingFailed,
  railDocumentSlots,
  slotFiles,
  slotHistoryLine,
  slotReadOnlyNote,
  slotVersionLine,
  slotVersions,
  type DocumentSlotGroup,
} from "./lib/document-slots";
export {
  LINKED_FILE_KIND_LABEL,
  fileFolderLabel,
  fileFolderName,
  linkedRecordPath,
  openDocumentFile,
  otherFileLine,
  otherFilesByFolder,
  viewStoredFile,
  type OtherFilesGroup,
} from "./lib/document-files";
export { documentSlotsSignalHitsOwner, hookedTrailerUuid } from "./realtime/document-slots-signal";
export { useDocumentSlotsRealtime } from "./realtime/use-document-slots-realtime";
