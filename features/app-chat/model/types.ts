/**
 * App chat — type seam over the generated client.
 *
 * The in-app chat between company users, distinct from the Telegram and email
 * sections of the chat panel: it has its own channels, messages, participants
 * and read receipts on the backend.
 */
export type {
  ChannelCreate,
  ChannelListResponse,
  ChannelRead,
  ChannelUpdate,
  ChatChannelsGetUserChannelsParams,
  ChatMessagesGetMessagesParams,
  ChatParticipantsGetValidUsersParams,
  FileSummary,
  LastMessageSummary,
  MessageListResponse,
  MessageRead,
  MessageSenderSummary,
  ParentMessageSummary,
  ParticipantSummary,
  ReceiptSummary,
  ValidUserSummary,
  ValidUsersListResponse,
} from "@/shared/api/generated/models";
