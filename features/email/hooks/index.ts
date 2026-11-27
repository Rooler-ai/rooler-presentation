export { useEmailFoldersQuery } from "./use-email-folders-query";
export { useEmailThreadsListQuery } from "./use-email-threads-list-query";
export { useEmailThreadMessagesQuery } from "./use-email-thread-messages-query";
export { useSendEmailMessageMutation } from "./use-send-email-message-mutation";
export {
  usePropagateEmailAttributeMutation,
  type PropagateEmailAttributeVariables,
} from "./use-propagate-email-attribute-mutation";
export { useEmailGrants, type EmailGrant } from "@/entities/email";
export { useEmailGrantsListQuery } from "./use-email-grants-list-query";
export { useEmailThreadsUnreadCount } from "./use-email-threads-unread-count";
export * from "./use-email-attributes";
