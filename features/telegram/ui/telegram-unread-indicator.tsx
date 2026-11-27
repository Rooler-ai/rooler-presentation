/**
 * Telegram Unread Indicator
 *
 * Small component that shows red dot when there are unread messages.
 * Reads the cached dialog list and updates as unread counts change.
 */

import React from "react";
import { useTelegramDialogsList } from "../hooks/use-telegram-dialogs";

interface TelegramUnreadIndicatorProps {
  /** Entity IDs to check for unread messages */
  entityIds: number[];
}

export function TelegramUnreadIndicator({ entityIds }: TelegramUnreadIndicatorProps) {
  // Reads the cached chat list; never fetches it — this dot rides along on
  // rows that may be on screen with no chat panel open.
  const dialogs = useTelegramDialogsList();
  const hasUnreadMessages = entityIds.some((entityId) => {
    const dialog = dialogs.find((d) => d.id === entityId);
    return dialog != null && (dialog.unread_count ?? 0) > 0;
  });

  if (!hasUnreadMessages) {
    return null;
  }

  return (
    <div className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-background" />
  );
}
