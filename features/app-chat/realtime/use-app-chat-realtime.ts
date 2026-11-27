"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { useUser } from "@/entities/user";
import { realtimeEventBus, type EventBusHandler } from "@/shared/realtime/event-bus";
import type { ChatEventBase } from "@/shared/realtime/types";
import { useScopeKeyOptional, useSelectedCompanyUuids } from "@/shared/tenancy";

import { appChatKeys } from "../api/query-keys";
import {
  applyChannelDeleted,
  applyChannelRead,
  applyChannelUpdated,
  applyMessageDeleted,
  applyMessageEdited,
  applyMessagesRead,
  applyNewMessage,
  applyParticipantAdded,
  applyParticipantLeft,
  applyParticipantRemoved,
} from "./apply-chat-event";
import { isChatEventInSelection } from "./chat-event-in-selection";

/**
 * Centrifugo keeps ~300s of channel history and replays it after a short drop,
 * so only a longer absence can leave holes worth a refetch.
 */
const RECOVERY_WINDOW_MS = 5 * 60 * 1000;

/**
 * Binds the `chat:user-{uuid}` stream to the app-chat caches.
 *
 * The connection itself is not ours — `RealtimeProvider` owns one Centrifugo
 * client per session and the event bus routes publications by channel family;
 * this hook only registers handlers, like the telegram/email/import ones.
 */
export function useAppChatRealtime(isAuthenticated: boolean) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKeyOptional();
  const selectedCompanyUuids = useSelectedCompanyUuids();
  const user = useUser();
  const currentUserUuid = user?.uuid ?? null;

  useEffect(() => {
    if (!isAuthenticated) return;

    /**
     * `chat:user-{uuid}` is per USER while every cache below is per company
     * SELECTION, so someone employed by two companies receives both companies'
     * traffic on one stream. Every event names its company (BAC-335 A1) —
     * anything outside the selected companies is dropped rather than filed
     * into the selection on screen, which would show a foreign conversation in
     * the rail (all companies selected = nothing to drop). Those caches refetch
     * on the next selection change anyway.
     *
     * An event without the field (a server older than BAC-335) is applied, so
     * this stays a filter rather than a kill switch.
     *
     * The caches are patched under the bus's scope key — the one it was
     * initialised with, the same `useScopeKey()` the chat queries use.
     */
    const forActiveCompany =
      <T extends ChatEventBase>(handler: EventBusHandler<T>): EventBusHandler<T> =>
      (qc, scope, event, ctx) => {
        if (!isChatEventInSelection(selectedCompanyUuids, event.company_uuid)) return;
        handler(qc, scope, event, ctx);
      };

    const unbind = [
      realtimeEventBus.onChat(
        "new_message",
        forActiveCompany((qc, scope, event) => applyNewMessage(qc, scope, event, currentUserUuid)),
      ),
      realtimeEventBus.onChat(
        "message_edited",
        forActiveCompany((qc, scope, event) => applyMessageEdited(qc, scope, event)),
      ),
      realtimeEventBus.onChat(
        "message_deleted",
        forActiveCompany((qc, scope, event) => applyMessageDeleted(qc, scope, event)),
      ),
      realtimeEventBus.onChat(
        "messages_read",
        forActiveCompany((qc, scope, event) => applyMessagesRead(qc, scope, event)),
      ),
      realtimeEventBus.onChat(
        "channel_read",
        forActiveCompany((qc, scope, event) => applyChannelRead(qc, scope, event)),
      ),
      realtimeEventBus.onChat(
        "participant_added",
        forActiveCompany((qc, scope, event) => applyParticipantAdded(qc, scope, event)),
      ),
      realtimeEventBus.onChat(
        "participant_removed",
        forActiveCompany((qc, scope, event) =>
          applyParticipantRemoved(qc, scope, event, currentUserUuid),
        ),
      ),
      realtimeEventBus.onChat(
        "participant_left",
        forActiveCompany((qc, scope, event) =>
          applyParticipantLeft(qc, scope, event, currentUserUuid),
        ),
      ),
      realtimeEventBus.onChat(
        "channel_updated",
        forActiveCompany((qc, scope, event) => applyChannelUpdated(qc, scope, event)),
      ),
      realtimeEventBus.onChat(
        "channel_deleted",
        forActiveCompany((qc, scope, event) => applyChannelDeleted(qc, scope, event)),
      ),
    ];

    return () => unbind.forEach((off) => off());
  }, [isAuthenticated, selectedCompanyUuids, currentUserUuid]);

  // Gap recovery: a tab hidden longer than Centrifugo's history window comes
  // back with holes the replay cannot fill, so re-read the rail from REST.
  useEffect(() => {
    if (!isAuthenticated) return;
    let hiddenAt: number | null = null;

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt ??= Date.now();
        return;
      }
      const since = hiddenAt;
      hiddenAt = null;
      if (since !== null && Date.now() - since > RECOVERY_WINDOW_MS) {
        void queryClient.invalidateQueries({ queryKey: appChatKeys.all(scopeKey) });
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [isAuthenticated, scopeKey, queryClient]);
}
