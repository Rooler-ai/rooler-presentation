"use client";

import { useState } from "react";

import { EntityDetailPanels } from "@/widgets/entity-detail-panels";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { StackedCardsNotifications } from "@/widgets/stacked-cards-notifications";
import { LiveBoardDispatchChatCell } from "@/widgets/live-board-dispatch-chat-cell";
import { LiveBoardTelegramUnreadDotWidget } from "@/widgets/live-board-telegram-unread-dot";
import { LiveBoardWeekCell, LiveBoardWeekProvider } from "@/widgets/live-board-week";
import EmailComponent from "@/features/email/ui/email-component";
import { EXPORT_TABLE_KEYS, useTableExport } from "@/features/data-export";
import { LIVE_BOARD_DEFAULT_LIMIT, LiveBoardStats, LiveBoardTable } from "@/features/live-board";

export default function LiveBoardPage() {
  // The board is about the trucks on the road, so a truck opens its full detail
  // page rather than the `?truck=` drawer — the trucks table's behaviour. The
  // `?from=` it carries brings the page's back arrow back to this board.
  const { onOpenTruckPage, onOpenTrailer, onOpenLoad } = useEntityDetailUrlOpeners();

  const [limit, setLimit] = useState<number>(LIVE_BOARD_DEFAULT_LIMIT);

  const { onExport, onExportAll, isExportDisabled } = useTableExport(EXPORT_TABLE_KEYS.live_board);

  // The week pane shows the gross board — rates, drafts, notes — so it takes
  // the Calendar's permission; without it the board is the table alone.
  const canSeeGrossBoard = useCan(PERMISSIONS.GROSS_BOARD_READ);

  return (
    // Edge to edge like Loads and Fuel > Transactions: the tenant shell's
    // padding is cancelled here and reapplied around the content, so the board
    // gets the full width of the viewport. `relative` anchors the notification
    // stack, which positions itself against this frame.
    <div className="relative -mx-4 -my-4 flex min-h-0 flex-1 flex-col md:-mx-6 lg:-mx-8 lg:-my-6">
      <EntityDetailPanels />
      <StackedCardsNotifications />
      <header className="flex h-[55px] shrink-0 items-center border-b border-line bg-surface px-4">
        <h1 className="text-xl leading-8 font-medium text-label">Live board</h1>
      </header>
      <div className="flex min-h-0 flex-1 flex-col px-4 pt-2 pb-4">
        {/* The week column's cards — the calendar's — share one event popover. */}
        <LiveBoardWeekProvider onOpenLoad={onOpenLoad}>
          <LiveBoardTable
            emailForLoad={EmailComponent}
            onExport={onExport}
            onExportAll={onExportAll}
            isExportDisabled={isExportDisabled}
            telegramUnreadForEntityIds={LiveBoardTelegramUnreadDotWidget}
            dispatchChatCell={LiveBoardDispatchChatCell}
            weekEventsCell={canSeeGrossBoard ? LiveBoardWeekCell : undefined}
            onOpenTruck={onOpenTruckPage}
            onOpenTrailer={onOpenTrailer}
            onOpenLoad={onOpenLoad}
            limit={limit}
          />
        </LiveBoardWeekProvider>
        <LiveBoardStats limit={limit} onLimitChange={setLimit} />
      </div>
    </div>
  );
}
