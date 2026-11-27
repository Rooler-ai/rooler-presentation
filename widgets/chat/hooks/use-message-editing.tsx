import { useState } from "react";
import { useEditMessage } from "@/features/telegram";
import type { TelegramSessionInfo } from "@/shared/api/generated/models";
import { showApiErrorToast } from "@/shared/ui";
import { notifyChat } from "../lib/notify";

interface UseMessageEditingParams {
  activeSession: TelegramSessionInfo | null;
  activeChatId: number | null;
}

/**
 * Inline message editing: tracks which message is being edited and its draft
 * text, then persists the edit. The edit mutation patches the cached history
 * with the row the server returns, so the bubble shows the new text without a
 * reload — the `reloadMessages` this hook used to take went with the store.
 */
export function useMessageEditing({ activeSession, activeChatId }: UseMessageEditingParams) {
  const editMessage = useEditMessage();
  const [editingMessageId, setEditingMessageId] = useState<number | null>(null);
  const [editingText, setEditingText] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const startEdit = (messageId: number, currentText: string) => {
    setEditingMessageId(messageId);
    setEditingText(currentText);
  };

  const cancelEdit = () => {
    setEditingMessageId(null);
    setEditingText("");
  };

  const saveEdit = async () => {
    if (!activeSession || !activeChatId || !editingMessageId || !editingText.trim()) {
      return;
    }

    setIsSaving(true);

    try {
      await editMessage(activeSession.uuid, activeChatId, editingMessageId, editingText.trim());

      notifyChat(<>Message edited successfully</>, "success");

      // Clear editing state
      setEditingMessageId(null);
      setEditingText("");
    } catch (error: unknown) {
      // Reported by the interceptor; the message stays in edit mode with the draft (F051).
      showApiErrorToast(error, "Could not edit the message.");
    } finally {
      setIsSaving(false);
    }
  };

  return {
    editingMessageId,
    editingText,
    setEditingText,
    isSaving,
    startEdit,
    cancelEdit,
    saveEdit,
  };
}
