"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useUser } from "@/entities/user";
import { useScopeKey, useSingleCompanyId, withCompanyUuid } from "@/shared/tenancy";

import { appChatApi } from "../api/requests";
import { appChatKeys } from "../api/query-keys";
import { applyNewMessage } from "../realtime/apply-chat-event";
import type { ChannelCreate, ChannelListResponse } from "../model/types";

/**
 * Writes that change the shape of the rail (a new or dropped conversation)
 * invalidate the whole app-chat scope; message-level writes patch the cache
 * instead, because the realtime stream carries the same change and a refetch
 * would just race it.
 */
function useInvalidateAll() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => queryClient.invalidateQueries({ queryKey: appChatKeys.all(scopeKey) });
}

export function useSendMessageMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const user = useUser();

  return useMutation({
    mutationFn: ({
      channelUuid,
      content,
      file,
      parentMessageUuid,
    }: {
      channelUuid: string;
      content?: string;
      file?: File | null;
      parentMessageUuid?: string | null;
    }) =>
      appChatApi.sendMessage(channelUuid, {
        content: content?.trim() || undefined,
        parent_message_uuid: parentMessageUuid ?? null,
        file: file ?? null,
      }),
    onSuccess: (message, variables) => {
      // The stream echoes our own message back, but that is not guaranteed and
      // would arrive later anyway — show it now. Both paths dedupe by uuid.
      applyNewMessage(
        queryClient,
        scopeKey,
        { type: "new_message", channel_uuid: variables.channelUuid, message },
        user?.uuid ?? null,
      );
    },
  });
}

export function useDeleteMessageMutation() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (messageUuid: string) => appChatApi.deleteMessage(messageUuid),
    onSuccess: () => invalidate(),
  });
}

export function useEditMessageMutation() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ messageUuid, content }: { messageUuid: string; content: string }) =>
      appChatApi.editMessage(messageUuid, content),
    onSuccess: () => invalidate(),
  });
}

/**
 * "Mark everything in this channel read" — fired when a thread is opened.
 *
 * The badge is zeroed locally rather than refetched: the backend does not
 * guarantee fanning our own actions back to us, so waiting for a `channel_read`
 * event can leave the badge up forever.
 */
export function useMarkChannelReadMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (channelUuid: string) => appChatApi.markChannelRead(channelUuid),
    onSuccess: (_result, channelUuid) => {
      queryClient.setQueriesData<ChannelListResponse>(
        { queryKey: appChatKeys.lists(scopeKey) },
        (old) =>
          old
            ? {
                ...old,
                channels: (old.channels ?? []).map((channel) =>
                  channel.uuid === channelUuid ? { ...channel, unread_count: 0 } : channel,
                ),
              }
            : old,
      );
    },
  });
}

/**
 * Deleting is the creator's privilege (the backend rejects anyone else) and is
 * a soft delete server-side; everyone else leaves instead.
 */
export function useDeleteChannelMutation() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (channelUuid: string) => appChatApi.deleteChannel(channelUuid),
    onSuccess: () => invalidate(),
  });
}

/** The creator cannot leave their own channel — they delete it. */
export function useLeaveChannelMutation() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (channelUuid: string) => appChatApi.leaveChannel(channelUuid),
    onSuccess: () => invalidate(),
  });
}

/**
 * New conversation. A channel belongs to ONE company and every participant
 * must be a member of it: under one company the backend defaults to it, under
 * several `company_uuid` is the new-chat screen's `CompanyField` pick — sent
 * only when it is not the page's one company (`withCompanyUuid`). The 422
 * "needs one company" lands on that field (`setCompanyChoiceError`).
 */
export function useCreateChannelMutation() {
  const invalidate = useInvalidateAll();
  const singleCompanyId = useSingleCompanyId();
  return useMutation({
    mutationFn: ({ company_uuid, ...data }: ChannelCreate) =>
      appChatApi.createChannel(withCompanyUuid(data, company_uuid, singleCompanyId)),
    onSuccess: () => invalidate(),
  });
}
