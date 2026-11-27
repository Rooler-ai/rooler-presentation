"use client";

import { useTelegramDialogsList } from "@/features/telegram";
import type { EnrichedDialogResult } from "@/shared/api/generated/models";

type Dialogs = EnrichedDialogResult[];

// This widget is mounted once per live-board row, and every one of them
// re-runs when the cached list changes. Deriving a Set once per dialogs array
// (WeakMap-cached on the array reference, which TanStack keeps stable between
// renders) keeps each row at O(entityIds) instead of O(entityIds × dialogs).
const unreadIdsCache = new WeakMap<Dialogs, Set<number>>();

const getUnreadDialogIds = (dialogs: Dialogs): Set<number> => {
  let ids = unreadIdsCache.get(dialogs);
  if (!ids) {
    ids = new Set(dialogs.filter((d) => (d.unread_count ?? 0) > 0).map((d) => d.id));
    unreadIdsCache.set(dialogs, ids);
  }
  return ids;
};

/**
 * Unread indicator for live-board chat column — lives in `widgets/` so
 * `features/live-board` does not import `features/telegram`.
 */
export const LiveBoardTelegramUnreadDotWidget = ({ entityIds }: { entityIds: number[] }) => {
  const unreadIds = getUnreadDialogIds(useTelegramDialogsList());
  const hasUnreadMessages = entityIds.some((entityId) => unreadIds.has(entityId));

  if (!hasUnreadMessages) return null;

  return (
    <div className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-background" />
  );
};
