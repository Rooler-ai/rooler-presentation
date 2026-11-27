import { useState } from "react";

/**
 * Multi-select state for the message list: which messages are selected and
 * whether the chat is in selection mode. Message ids are stored as strings.
 */
export function useMessageSelection() {
  const [selectedMessages, setSelectedMessages] = useState<Set<string>>(new Set());
  const [isSelectionMode, setIsSelectionMode] = useState(false);

  const toggle = (messageId: number) => {
    setSelectedMessages((prev) => {
      const next = new Set(prev);
      const id = String(messageId);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  /** Enter selection mode with a single message pre-selected */
  const enterWith = (messageId: number) => {
    setIsSelectionMode(true);
    setSelectedMessages(new Set([String(messageId)]));
  };

  /** Leave selection mode and clear the selection */
  const exit = () => {
    setIsSelectionMode(false);
    setSelectedMessages(new Set());
  };

  return { selectedMessages, isSelectionMode, toggle, enterWith, exit };
}
