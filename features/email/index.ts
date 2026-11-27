/** Email feature — Nylas threads/messages, UI, TanStack Query hooks, realtime WS. */

export { useEmailRealtime } from "./realtime/use-email-realtime";
export { markEmailThreadAsRead } from "./lib/mark-as-read";
export { shouldGuardMessageLinks, verdictEventToSecurity } from "./lib/message-security";
export { useReportPhishing } from "./hooks/use-message-security";

export * from "./api";
export * from "./model";
export * from "./hooks";

export {
  EmailComponent,
  EmailContentRenderer,
  SimpleEmailContentRenderer,
  EmailConnect,
  EmailConnectDialog,
  EmailThreadList,
  EmailThreadFilter,
  buildEmailThreadFilters,
  defaultEmailFilterState,
  EmailGrantSwitcher,
  EmailAttributeSwitcher,
  EmailExpiredGrant,
  EmailAttachmentTree,
  EmailNoThreads,
  EmailLoadingMessages,
  showEmailThreadAssociationToast,
  EmailSorry,
  MessageSecurityBanner,
} from "./ui";
