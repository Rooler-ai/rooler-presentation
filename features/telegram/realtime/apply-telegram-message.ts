import type { TelegramNotification } from "@/shared/realtime/types";

import {
  findCachedDialog,
  incrementDialogUnreadInCache,
  touchDialogInCache,
  upsertDialogInCache,
} from "../model/dialogs-cache";
import { pullNewMessagesIntoCache } from "../model/messages-cache";

/**
 * The ids a notification's `chat_id` may stand for in the dialog list: as
 * sent, absolute, and — for a supergroup or channel — without the `100` prefix
 * of Telegram's Bot API form (`-1002800748539` → `2800748539`). The list's own
 * id is whichever of them matches.
 */
export function chatIdCandidates(chatId: number): number[] {
  const absId = Math.abs(chatId);
  const digits = String(absId);
  const stripped = digits.startsWith("100") && digits.length >= 12 ? Number(digits.slice(3)) : null;

  return [...new Set([chatId, absId, ...(stripped === null ? [] : [stripped])])];
}

/**
 * One `telegram_message` publication (`notifications:user-{id}`): a message
 * arrived in one of the account's chats. The notification names the chat and
 * little else — no message body — so it drives two cache edits:
 *
 *  - the dialog list gets its unread badge bumped (or a row added for a chat
 *    the list has not seen yet) — unless the message is the account's own,
 *    sent from another device (`out`): then the conversation only moves up,
 *    since nothing is unread for the person who wrote it; and
 *  - the chat's cached history is brought up to date from the server — see
 *    `pullNewMessagesIntoCache` for what that means for an open, a closed and
 *    a still-loading chat. `message_id` lets an open chat that already holds
 *    the row (sent from this very client) skip the request.
 *
 * Both edits are scoped to the account the notification names
 * (`session_uuid` / `connection_uuid`): several accounts can be connected at
 * once, and a message to one must not bump a badge in another's list. A
 * notification without one (the service's auto-reconnect path) edits every
 * account's caches, as before.
 *
 * Returns the pull so the bus can report its rejection (error-handling §2.6).
 */
export function applyTelegramMessage(payload: TelegramNotification): Promise<void> {
  if (!payload.chat_id) return Promise.resolve();

  const chatId = Number(payload.chat_id);
  const candidates = chatIdCandidates(chatId);
  const stamp = payload.timestamp ?? new Date().toISOString();
  const outgoing = payload.out === true;
  const sessionUuid = payload.session_uuid ?? payload.connection_uuid ?? null;
  const scope = { sessionUuid };
  const knownId = candidates.find((candidate) => findCachedDialog(candidate, scope) !== null);

  if (knownId !== undefined) {
    if (outgoing) touchDialogInCache(knownId, stamp, scope);
    else incrementDialogUnreadInCache(knownId, stamp, scope);
  } else {
    upsertDialogInCache(
      {
        id: chatId,
        type: chatId < 0 ? "group" : "user",
        title: payload.chat_title ?? null,
        username: payload.sender_username ?? null,
        first_name: null,
        last_name: null,
        unread_count: outgoing ? 0 : 1,
        last_message_date: stamp,
        is_pinned: false,
        ...(payload.attribute?.uuid
          ? {
              attribute_uuid: payload.attribute.uuid,
              workflow_status: payload.attribute.workflow_status ?? null,
            }
          : {}),
      },
      scope,
    );
  }

  return pullNewMessagesIntoCache(candidates, payload.message_id, sessionUuid);
}
