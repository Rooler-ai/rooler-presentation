/**
 * E-sign entity — the shared ground of the E-sign section (Submitted's
 * packages and documents, Settings) and the driver page's Signatures: query
 * keys, status labels / tones, the action routing rule and its callers, the
 * status / stats queries, Submitted's toolbar and the realtime refetch.
 * Import only from `@/entities/esign`. Docs: docs/guides/esign/handoff.md.
 */
export { esignKeys, type EsignKeyRoot } from "./api/query-keys";
export {
  downloadEsignSignedCopies,
  fetchEsignSigningLink,
  openEsignCountersignLink,
  remindEsignPackage,
  resendEsignPackage,
  syncEsignPackage,
  voidEsignPackage,
} from "./api/package-actions";
export * from "./model/status";
export {
  EMAIL_OWNER_TYPE,
  HIRING_OWNER_TYPE,
  resolveEsignActions,
  type EsignAction,
  type EsignActionKind,
  type EsignActionRoute,
  type EsignActionRow,
} from "./model/actions";
export { PACKAGE_COMPANY_PARAM, PACKAGE_PARAM, esignPackageHref } from "./model/board-links";
export { useEsignStats, useEsignStatus } from "./hooks/use-esign-queries";
export { useEsignRealtime } from "./realtime/use-esign-realtime";
export { isEsignSignal } from "./realtime/esign-signal";
export {
  EsignStatusSelect,
  EsignSubmittedToolbar,
  esignStatusFilterJson,
  type EsignStatusOption,
} from "./ui/esign-submitted-toolbar";
