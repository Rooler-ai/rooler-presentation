import { telegramMessagingMarkAsRead } from "@/shared/api/generated/telegram-messaging/telegram-messaging";
import { logger } from "@/shared/lib/logger";
import { markDialogReadInCache } from "../model/dialogs-cache";

export interface TelegramMarkAsReadArgs {
  session_uuid: string;
  chat_id: string;
  max_message_id?: number;
}

/**
 * Mark a Telegram chat as read.
 *
 * REST replacement for the old Centrifugo RPC `telegram_mark_read`. Updates the
 * cached dialog list on success so the unread badge clears immediately.
 */
export async function markTelegramMessagesAsRead({
  session_uuid,
  chat_id,
  max_message_id,
}: TelegramMarkAsReadArgs): Promise<boolean> {
  try {
    await telegramMessagingMarkAsRead(
      { chat_id, ...(max_message_id !== undefined ? { max_message_id } : {}) },
      { session_uuid },
    );
    markDialogReadInCache(Number(chat_id));
    return true;
  } catch (err) {
    // Best-effort: the caller only gets `false` (the badge simply stays). HTTP
    // failures are already reported by the interceptor (no-op here); a store
    // throw becomes the only report.
    logger.captureException(err, {
      source: "telegram/mark-as-read",
      has_max_message_id: max_message_id !== undefined,
    });
    return false;
  }
}
