/**
 * Applies chat realtime publications to the TanStack cache.
 *
 * Realtime is an accelerator, not the source of truth: every event patches
 * already-fetched data, and anything that cannot be applied safely (unknown
 * channel, deleted last message) falls back to a REST refetch.
 *
 * There can be several cached variants of the rail (one per search query) and
 * of a thread (one per page), so every patch goes through `setQueriesData` on
 * a key *prefix*, never `setQueryData` on one exact key.
 */
import type { QueryClient } from "@tanstack/react-query";

import type { QueryScope } from "@/shared/api/create-query-keys";

import type {
  ChatChannelDeleted,
  ChatChannelRead,
  ChatChannelUpdated,
  ChatMessageDeleted,
  ChatMessageEdited,
  ChatMessagesRead,
  ChatNewMessage,
  ChatParticipantAdded,
  ChatParticipantLeft,
  ChatParticipantRemoved,
} from "@/shared/realtime/types";

import { appChatKeys } from "../api/query-keys";
import type {
  ChannelListResponse,
  ChannelRead,
  MessageListResponse,
  MessageRead,
} from "../model/types";

/** Identity fields only — see the warning on the embedded `channel` DTO. */
const IDENTITY_FIELDS = [
  "name",
  "description",
  "logo_url",
  "is_group",
  "participants",
  "created_by",
  "updated_at",
] as const satisfies readonly (keyof ChannelRead)[];

function mergeIdentity(row: ChannelRead, incoming: ChannelRead | undefined): ChannelRead {
  if (!incoming) return row;
  const merged: ChannelRead = { ...row };
  for (const field of IDENTITY_FIELDS) {
    if (incoming[field] !== undefined) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (merged as any)[field] = incoming[field];
    }
  }
  return merged;
}

// ── rail ────────────────────────────────────────────────────────────────────

function patchChannels(
  queryClient: QueryClient,
  scopeKey: QueryScope,
  updater: (channels: ChannelRead[]) => ChannelRead[],
) {
  queryClient.setQueriesData<ChannelListResponse>(
    { queryKey: appChatKeys.lists(scopeKey) },
    (old) => {
      if (!old) return old;
      const next = updater(old.channels ?? []);
      return next === old.channels ? old : { ...old, channels: next };
    },
  );
}

/** True when no cached rail knows this channel — the caller should refetch. */
function isChannelUnknown(
  queryClient: QueryClient,
  scopeKey: QueryScope,
  channelUuid: string,
): boolean {
  const caches = queryClient.getQueriesData<ChannelListResponse>({
    queryKey: appChatKeys.lists(scopeKey),
  });
  if (caches.length === 0) return false; // rail never fetched — nothing to fix
  return !caches.some(([, data]) =>
    (data?.channels ?? []).some((channel) => channel.uuid === channelUuid),
  );
}

function invalidateChannels(queryClient: QueryClient, scopeKey: QueryScope) {
  void queryClient.invalidateQueries({ queryKey: appChatKeys.lists(scopeKey) });
}

function invalidateMessages(queryClient: QueryClient, scopeKey: QueryScope, channelUuid: string) {
  void queryClient.invalidateQueries({
    queryKey: appChatKeys.messagesScope(scopeKey, channelUuid),
  });
}

// ── thread ──────────────────────────────────────────────────────────────────

function patchMessages(
  queryClient: QueryClient,
  scopeKey: QueryScope,
  channelUuid: string,
  updater: (messages: MessageRead[]) => MessageRead[],
) {
  queryClient.setQueriesData<MessageListResponse>(
    { queryKey: appChatKeys.messagesScope(scopeKey, channelUuid) },
    (old) => {
      if (!old) return old;
      const next = updater(old.messages ?? []);
      if (next === old.messages) return old;
      return {
        ...old,
        messages: next,
        total: next.length > (old.messages ?? []).length ? old.total + 1 : old.total,
      };
    },
  );
}

// ── handlers ────────────────────────────────────────────────────────────────

/**
 * A `new_message` we echo locally after our own send. No stream filter runs
 * on it, so the company the stream would name is not needed.
 */
export type LocalNewMessage = Omit<ChatNewMessage, "company_uuid"> &
  Partial<Pick<ChatNewMessage, "company_uuid">>;

export function applyNewMessage(
  queryClient: QueryClient,
  scopeKey: QueryScope,
  event: LocalNewMessage,
  currentUserUuid: string | null,
) {
  const { channel_uuid: channelUuid, message } = event;
  // The sender gets a copy of their own message — dedupe by uuid.
  patchMessages(queryClient, scopeKey, channelUuid, (messages) =>
    messages.some((item) => item.uuid === message.uuid) ? messages : [message, ...messages],
  );

  if (isChannelUnknown(queryClient, scopeKey, channelUuid)) {
    invalidateChannels(queryClient, scopeKey);
    return;
  }

  const isOwn = message.sender?.uuid === currentUserUuid;
  patchChannels(queryClient, scopeKey, (channels) => {
    const index = channels.findIndex((channel) => channel.uuid === channelUuid);
    if (index < 0) return channels;
    const row = channels[index] as ChannelRead;
    const updated: ChannelRead = {
      ...row,
      unread_count: isOwn ? 0 : (event.unread_count ?? row.unread_count ?? 0),
      last_message: {
        uuid: message.uuid,
        content: message.content,
        preview: event.preview ?? message.preview ?? message.content,
        created_at: message.created_at,
        sender_uuid: message.sender?.uuid ?? null,
        sender_name: message.sender?.full_name ?? null,
        has_attachment: (message.attachments ?? []).length > 0,
        is_edited: message.is_edited ?? false,
      },
      updated_at: message.created_at,
    };
    // Newest conversation first, as the rail is sorted server-side.
    return [updated, ...channels.slice(0, index), ...channels.slice(index + 1)];
  });
}

export function applyMessageEdited(
  queryClient: QueryClient,
  scopeKey: QueryScope,
  event: ChatMessageEdited,
) {
  const { channel_uuid: channelUuid, message } = event;
  patchMessages(queryClient, scopeKey, channelUuid, (messages) => {
    const index = messages.findIndex((item) => item.uuid === message.uuid);
    if (index < 0) return messages;
    const next = [...messages];
    next[index] = message;
    return next;
  });

  patchChannels(queryClient, scopeKey, (channels) =>
    channels.map((channel) =>
      channel.uuid === channelUuid && channel.last_message?.uuid === message.uuid
        ? {
            ...channel,
            last_message: {
              ...channel.last_message,
              content: message.content,
              preview: message.preview ?? message.content,
              is_edited: true,
            },
          }
        : channel,
    ),
  );
}

export function applyMessageDeleted(
  queryClient: QueryClient,
  scopeKey: QueryScope,
  event: ChatMessageDeleted,
) {
  const { channel_uuid: channelUuid, message_uuid: messageUuid } = event;
  queryClient.setQueriesData<MessageListResponse>(
    { queryKey: appChatKeys.messagesScope(scopeKey, channelUuid) },
    (old) => {
      if (!old) return old;
      const next = (old.messages ?? []).filter((item) => item.uuid !== messageUuid);
      if (next.length === (old.messages ?? []).length) return old;
      return { ...old, messages: next, total: Math.max(0, old.total - 1) };
    },
  );

  // Only the server knows what the new last message is.
  const wasLast = queryClient
    .getQueriesData<ChannelListResponse>({ queryKey: appChatKeys.lists(scopeKey) })
    .some(([, data]) =>
      (data?.channels ?? []).some(
        (channel) => channel.uuid === channelUuid && channel.last_message?.uuid === messageUuid,
      ),
    );
  if (wasLast) invalidateChannels(queryClient, scopeKey);
}

/** Flip one reader's receipt on the named messages. */
function markRead(
  queryClient: QueryClient,
  scopeKey: QueryScope,
  channelUuid: string,
  readerUuid: string,
  messageUuids: string[],
) {
  const readAt = new Date().toISOString();
  const target = new Set(messageUuids);

  patchMessages(queryClient, scopeKey, channelUuid, (messages) =>
    messages.map((message) => {
      if (!target.has(message.uuid)) return message;
      const receipts = (message.receipts ?? []).map((receipt) =>
        receipt.user_uuid === readerUuid ? { ...receipt, is_read: true, read_at: readAt } : receipt,
      );
      const readCount = receipts.filter((receipt) => receipt.is_read).length;
      return { ...message, receipts, read_count: readCount };
    }),
  );
}

export function applyMessagesRead(
  queryClient: QueryClient,
  scopeKey: QueryScope,
  event: ChatMessagesRead,
) {
  markRead(queryClient, scopeKey, event.channel_uuid, event.reader_uuid, event.message_uuids);
  assignUnread(queryClient, scopeKey, event.channel_uuid, event.unread_count);
}

export function applyChannelRead(
  queryClient: QueryClient,
  scopeKey: QueryScope,
  event: ChatChannelRead,
) {
  const { channel_uuid: channelUuid, reader_uuid: readerUuid } = event;

  // Opening a conversation reads it in bulk, and the event now names what that
  // covered (BAC-335 A2) — patch instead of refetching the whole thread every
  // time the other side looks at it. `truncated` means the server dropped the
  // list rather than shortening it (a backlog past ~500), and there a refetch
  // is genuinely the cheaper option.
  if (event.truncated || !event.message_uuids?.length) {
    invalidateMessages(queryClient, scopeKey, channelUuid);
  } else {
    markRead(queryClient, scopeKey, channelUuid, readerUuid, event.message_uuids);
  }

  assignUnread(queryClient, scopeKey, channelUuid, event.unread_count);
}

function assignUnread(
  queryClient: QueryClient,
  scopeKey: QueryScope,
  channelUuid: string,
  unreadCount: number | undefined,
) {
  if (unreadCount === undefined) return;
  patchChannels(queryClient, scopeKey, (channels) =>
    channels.map((channel) =>
      channel.uuid === channelUuid ? { ...channel, unread_count: unreadCount } : channel,
    ),
  );
}

export function applyParticipantAdded(
  queryClient: QueryClient,
  scopeKey: QueryScope,
  event: ChatParticipantAdded,
) {
  // Doubles as "channel created" for everyone but the creator.
  if (isChannelUnknown(queryClient, scopeKey, event.channel_uuid)) {
    invalidateChannels(queryClient, scopeKey);
    return;
  }
  mergeChannelIdentity(queryClient, scopeKey, event.channel_uuid, event.channel);
}

export function applyParticipantRemoved(
  queryClient: QueryClient,
  scopeKey: QueryScope,
  event: ChatParticipantRemoved,
  currentUserUuid: string | null,
) {
  if (event.removed_user?.uuid && event.removed_user.uuid === currentUserUuid) {
    dropChannel(queryClient, scopeKey, event.channel_uuid);
    return;
  }
  mergeChannelIdentity(queryClient, scopeKey, event.channel_uuid, event.channel);
}

export function applyParticipantLeft(
  queryClient: QueryClient,
  scopeKey: QueryScope,
  event: ChatParticipantLeft,
  currentUserUuid: string | null,
) {
  if (event.user?.uuid && event.user.uuid === currentUserUuid) {
    dropChannel(queryClient, scopeKey, event.channel_uuid);
    return;
  }
  mergeChannelIdentity(queryClient, scopeKey, event.channel_uuid, event.channel);
}

export function applyChannelUpdated(
  queryClient: QueryClient,
  scopeKey: QueryScope,
  event: ChatChannelUpdated,
) {
  mergeChannelIdentity(queryClient, scopeKey, event.channel_uuid, event.channel);
}

export function applyChannelDeleted(
  queryClient: QueryClient,
  scopeKey: QueryScope,
  event: ChatChannelDeleted,
) {
  dropChannel(queryClient, scopeKey, event.channel_uuid);
}

function mergeChannelIdentity(
  queryClient: QueryClient,
  scopeKey: QueryScope,
  channelUuid: string,
  incoming: ChannelRead | undefined,
) {
  patchChannels(queryClient, scopeKey, (channels) =>
    channels.map((channel) =>
      channel.uuid === channelUuid ? mergeIdentity(channel, incoming) : channel,
    ),
  );
}

function dropChannel(queryClient: QueryClient, scopeKey: QueryScope, channelUuid: string) {
  patchChannels(queryClient, scopeKey, (channels) =>
    channels.filter((channel) => channel.uuid !== channelUuid),
  );
  queryClient.removeQueries({ queryKey: appChatKeys.messagesScope(scopeKey, channelUuid) });
}
