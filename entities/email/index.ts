/**
 * `email` entity — cross-feature primitives, shared by `features/email`,
 * `features/integrations`, `features/live-board` and the email-bridge widgets
 * without crossing feature boundaries. Import from `@/entities/email` only.
 *
 * Connected accounts (grants) and thread attributes live in the TanStack Query
 * cache; threads are still a Zustand store awaiting the same move.
 */
export { emailGrantKeys, emailAttributeKeys } from "./model/query-keys";
export { isGrantStale } from "./model/grant-state";
export {
  EMAIL_OAUTH_PROVIDER_KEYS,
  emailOAuthProviderOf,
  startEmailOAuth,
  readEmailOAuthReturn,
  withoutEmailOAuthReturn,
  type EmailOAuthProvider,
} from "./lib/email-oauth";
export { useReconnectMailbox } from "./hooks/use-reconnect-mailbox";
export {
  useEmailGrantsQuery,
  useEmailGrants,
  fetchEmailGrants,
  listEmailGrants,
  applyEmailGrantUpdated,
  applyEmailGrantExpired,
  applyEmailGrantDeleted,
  type EmailGrant,
  type NylasEmailProvider,
} from "./hooks/use-email-grants";
export {
  useEmailAttributesQuery,
  useEmailAttributesSnapshot,
  useEmailAttributesList,
  useIsEmailAttributesLoading,
  useEmailAttributesError,
  useHasReceivedEmailAttributes,
  useEmailAttributesLastFetched,
  readEmailAttributes,
  setEmailAttributes,
  addEmailAttribute,
  handleNewEmailMessage,
  markEmailAttributeRead,
  useCreateEmailAttribute,
  useDeleteEmailAttribute,
  useUpdateEmailAttribute,
  useAssociateEmailAttributeWithLoad,
  type EmailAttribute,
  type EmailAttributesSnapshot,
} from "./hooks/use-email-attributes";
export { useEmailThreadsStore, type EmailThreadState } from "./model/stores/email-threads.store";
