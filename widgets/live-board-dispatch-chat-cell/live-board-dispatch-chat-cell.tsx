"use client";

import { RiTelegramLine } from "@remixicon/react";
import { Button } from "@/shared/ui/components/button";
import { ChatComponent } from "@/widgets/chat";
import type { DispatchChatCellProps } from "@/features/live-board";

/**
 * Собирает `ChatComponent` (`@/features/telegram`) + unread для live-board; в `widgets/`, чтобы
 * `features/live-board` не импортировал другие фичи (FSD).
 */
export const LiveBoardDispatchChatCell = ({
  row,
  actions,
}: DispatchChatCellProps) => {
  const TelegramUnread = actions.telegramUnreadForEntityIds;
  const { primaryDriverId, coDriverId } = row.original;
  const driverIds = [primaryDriverId];
  if (coDriverId) driverIds.push(coDriverId);
  const driverIdsParam = driverIds.filter(Boolean).join(",");

  const primaryAttrs = actions.getAttributesByDriver(primaryDriverId);
  const coAttrs = coDriverId
    ? actions.getAttributesByDriver(coDriverId)
    : [];
  const entityIds = [...primaryAttrs, ...coAttrs].map((attr) =>
    Number(attr.entity_id),
  );

  return (
    <div className="flex items-center justify-center">
      <div className="relative">
        <ChatComponent driverIds={driverIdsParam}>
          <Button
            variant="ghost"
            size="icon"
            className="size-10 cursor-pointer hover:bg-accent hover:text-accent-foreground [&_svg]:size-5"
          >
            <RiTelegramLine className="size-5 text-blue-400" />
          </Button>
        </ChatComponent>
        <TelegramUnread entityIds={entityIds} />
      </div>
    </div>
  );
};
