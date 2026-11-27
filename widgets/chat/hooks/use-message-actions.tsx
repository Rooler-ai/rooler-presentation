import { useDeleteMessages, usePinMessage, useUnpinMessage } from "@/features/telegram";
import type { TelegramSessionInfo } from "@/shared/api/generated/models";
import { showApiErrorToast } from "@/shared/ui";
import { notifyChat } from "../lib/notify";

interface UseMessageActionsParams {
  activeSession: TelegramSessionInfo | null;
  activeChatId: number | null;
}

/**
 * Per-message Telegram actions for the active chat: delete (single / many),
 * pin, and unpin — each with success/error toasts. `deleteMany` resolves to a
 * boolean so the caller can decide whether to leave selection mode.
 */
export function useMessageActions({ activeSession, activeChatId }: UseMessageActionsParams) {
  const deleteMessages = useDeleteMessages();
  const pinMessage = usePinMessage();
  const unpinMessage = useUnpinMessage();

  const deleteOne = async (messageId: number) => {
    if (!activeSession || !activeChatId) return;

    try {
      await deleteMessages(activeSession.uuid, activeChatId, [messageId], true);
      notifyChat(<>Message deleted successfully</>, "success");
    } catch (error) {
      // Reported by the interceptor / store; only the user-facing side is ours (F051).
      showApiErrorToast(error, "Could not delete the message.");
    }
  };

  const deleteMany = async (messageIds: number[]): Promise<boolean> => {
    if (!activeSession || !activeChatId || messageIds.length === 0) return false;

    try {
      await deleteMessages(activeSession.uuid, activeChatId, messageIds, true);
      notifyChat(<>{messageIds.length} message(s) deleted successfully</>, "success");
      return true;
    } catch (error) {
      showApiErrorToast(error, "Could not delete the messages.");
      return false;
    }
  };

  const pin = async (messageId: number) => {
    if (!activeSession || !activeChatId) return;

    try {
      await pinMessage(activeSession.uuid, activeChatId, messageId, { notify: false });
      notifyChat(<>Message pinned successfully</>, "success");
    } catch (error) {
      showApiErrorToast(error, "Could not pin the message.");
    }
  };

  const unpin = async (messageId: number) => {
    if (!activeSession || !activeChatId) return;

    try {
      await unpinMessage(activeSession.uuid, activeChatId, messageId);
      notifyChat(<>Message unpinned successfully</>, "success");
    } catch (error) {
      showApiErrorToast(error, "Could not unpin the message.");
    }
  };

  return { deleteOne, deleteMany, pin, unpin };
}
