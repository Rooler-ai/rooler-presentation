"use client";

import { useEffect } from "react";

import { realtimeEventBus } from "@/shared/realtime/event-bus";

import { useSupportSessionId } from "../hooks/use-support-chat";
import { applySupportEvent } from "./support-realtime";

/**
 * Binds the support events on `notifications:user-{id}` to the chat's caches
 * (BAC-528): a reply from the team, a ticket changing status. Mounted with the
 * panel, which is always in the shell — so the sidebar's unread badge moves
 * while the chat is closed too.
 *
 * What one event does is `applySupportEvent`; this hook only owns the
 * subscription. A reconnect is the realtime provider's to resync.
 */
export function useSupportChatRealtime(): void {
  const sessionId = useSupportSessionId();

  useEffect(() => {
    // The promise is returned, not voided: the bus reports a rejection itself.
    const unbind = [
      realtimeEventBus.onNotification("support.message_received", (queryClient, _scope, payload) =>
        applySupportEvent(queryClient, sessionId, payload.ticket_id),
      ),
      realtimeEventBus.onNotification(
        "support.ticket_status_changed",
        (queryClient, _scope, payload) =>
          applySupportEvent(queryClient, sessionId, payload.ticket_id),
      ),
    ];
    return () => unbind.forEach((off) => off());
  }, [sessionId]);
}
