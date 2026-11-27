/**
 * App chat — the in-app conversation surface between company users, backed by
 * the chat-channels / chat-messages / chat-participants / chat-receipts tags.
 * Distinct from the Telegram and email sections of the chat panel.
 */
export { useChannelsQuery } from "./hooks/use-channels-query";
export { useChannelMessagesQuery } from "./hooks/use-channel-messages-query";
export { useValidUsersQuery } from "./hooks/use-valid-users-query";
export {
  useCreateChannelMutation,
  useDeleteChannelMutation,
  useDeleteMessageMutation,
  useLeaveChannelMutation,
  useEditMessageMutation,
  useMarkChannelReadMutation,
  useSendMessageMutation,
} from "./hooks/use-chat-mutations";

export { formatBubbleTime, formatRailDate, initialsOf } from "./lib/format";
export {
  attachmentObjectUrl,
  formatFileSize,
  hasVisibleText,
  kindFromMime,
  revokeAttachmentCache,
  MAX_ATTACHMENT_BYTES,
  attachmentRejection,
  type AttachmentKind,
} from "./lib/attachments";

export { useAttachmentUpload } from "./hooks/use-attachment-upload";
export {
  toDraft,
  useAttachmentOutbox,
  type AttachmentDraft,
  type PendingUpload,
} from "./model/attachment-outbox";

export { useAppChatRealtime } from "./realtime/use-app-chat-realtime";

export { appChatKeys } from "./api/query-keys";

export type {
  ChannelRead,
  FileSummary,
  MessageRead,
  ParentMessageSummary,
  ParticipantSummary,
  ValidUserSummary,
} from "./model/types";
