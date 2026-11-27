"use client";

import { useEffect } from "react";
import { realtimeEventBus } from "@/shared/realtime/event-bus";

import { applyTelegramMessage } from "./apply-telegram-message";

/**
 * Binds `telegram_message` on `notifications:user-{id}` to the Telegram caches.
 * What one publication does lives in `applyTelegramMessage`; this hook only
 * owns the subscription. The open chat also polls for new messages
 * (`useTelegramChatMessages`), so a notification that never arrives is a
 * delay, not a message that waits for a reload.
 */
export function useTelegramRealtime(isAuthenticated: boolean) {
  useEffect(() => {
    if (!isAuthenticated) return;

    // The promise is returned, not voided: the bus reports a rejection itself.
    return realtimeEventBus.onNotification("telegram_message", (_qc, _cid, payload) =>
      applyTelegramMessage(payload),
    );
  }, [isAuthenticated]);
}
