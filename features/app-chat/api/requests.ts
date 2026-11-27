/**
 * Thin wrappers over the generated chat-* clients — one adapter file to fix if
 * the backend relocates the tags on a regen. The backend splits app chat across
 * four tags (channels / messages / participants / receipts); they are one
 * feature from the UI's point of view, so they are adapted together here.
 */
import {
  chatChannelsCreateNewChannel,
  chatChannelsDeleteChannelEndpoint,
  chatChannelsGetChannel,
  chatChannelsGetUserChannels,
  chatChannelsUpdateChannelDetails,
} from "@/shared/api/generated/chat-channels/chat-channels";
import {
  chatMessagesDeleteMessageEndpoint,
  chatMessagesEditMessage,
  chatMessagesGetMessages,
  chatMessagesSendMessageEndpoint,
} from "@/shared/api/generated/chat-messages/chat-messages";
import {
  chatParticipantsAddParticipant,
  chatParticipantsGetValidUsers,
  chatParticipantsLeaveChannelEndpoint,
  chatParticipantsRemoveParticipant,
} from "@/shared/api/generated/chat-participants/chat-participants";
import {
  chatReceiptsMarkChannelMessagesAsRead,
  chatReceiptsMarkMessagesAsRead,
} from "@/shared/api/generated/chat-receipts/chat-receipts";

import type {
  ChannelCreate,
  ChannelUpdate,
  ChatChannelsGetUserChannelsParams,
  ChatMessagesGetMessagesParams,
  ChatParticipantsGetValidUsersParams,
} from "../model/types";

export const appChatApi = {
  // Channels
  listChannels: (params?: ChatChannelsGetUserChannelsParams) => chatChannelsGetUserChannels(params),
  getChannel: (channelUuid: string) => chatChannelsGetChannel(channelUuid),
  /** A second 1-on-1 with the same person returns the existing channel. */
  createChannel: (data: ChannelCreate) => chatChannelsCreateNewChannel(data),
  updateChannel: (channelUuid: string, data: ChannelUpdate) =>
    chatChannelsUpdateChannelDetails(channelUuid, data),
  deleteChannel: (channelUuid: string) => chatChannelsDeleteChannelEndpoint(channelUuid),
  leaveChannel: (channelUuid: string) => chatParticipantsLeaveChannelEndpoint(channelUuid),

  // Messages. Newest first, so the thread renders them reversed.
  listMessages: (channelUuid: string, params?: ChatMessagesGetMessagesParams) =>
    chatMessagesGetMessages(channelUuid, params),
  /**
   * multipart: text and an optional file travel in one request.
   *
   * `options` reaches axios untouched — attachment uploads use it for the long
   * timeout and the progress callback. Do NOT bypass this wrapper and build the
   * request by hand: the shared axios instance defaults to
   * `Content-Type: application/json`, and axios 1.x silently JSON-encodes a
   * FormData body under that header, so the file never reaches the server.
   */
  sendMessage: (
    channelUuid: string,
    data: { content?: string; parent_message_uuid?: string | null; file?: Blob | null },
    options?: Parameters<typeof chatMessagesSendMessageEndpoint>[2],
  ) => chatMessagesSendMessageEndpoint(channelUuid, data, options),
  editMessage: (messageUuid: string, content: string) =>
    chatMessagesEditMessage(messageUuid, { content }),
  deleteMessage: (messageUuid: string) => chatMessagesDeleteMessageEndpoint(messageUuid),

  // Participants
  /** `options` carries an explicit `scopeHeader` when the list is for one company. */
  validUsers: (
    params?: ChatParticipantsGetValidUsersParams,
    options?: Parameters<typeof chatParticipantsGetValidUsers>[1],
  ) => chatParticipantsGetValidUsers(params, options),
  addParticipant: (channelUuid: string, userUuid: string) =>
    chatParticipantsAddParticipant(channelUuid, { user_uuid: userUuid }),
  removeParticipant: (channelUuid: string, userUuid: string) =>
    chatParticipantsRemoveParticipant(channelUuid, { user_uuid: userUuid }),

  // Receipts
  markMessagesRead: (messageUuids: string[]) =>
    chatReceiptsMarkMessagesAsRead({ message_uuids: messageUuids }),
  markChannelRead: (channelUuid: string) => chatReceiptsMarkChannelMessagesAsRead(channelUuid),
};
