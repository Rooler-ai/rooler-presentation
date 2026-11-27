"use client";

import type { ComponentType } from "react";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import type { Dispatch } from "../../model/dispatch";
import type { ColumnActions } from "./types";
import { ChatCell } from "./chat-cell";
import { EmailCell } from "./email-cell";

/** Ширина одной липкой колонки интеграций (px). */
export const LIVE_BOARD_INTEGRATION_COL_WIDTH = 88;

/** Общий контракт ячейки интеграции в строке dispatch (новые каналы — тот же shape). */
export type LiveBoardIntegrationCellProps = {
  row: { original: Dispatch };
  actions: ColumnActions;
};

/** Описание одной колонки в правом «рейле» интеграций. */
export type LiveBoardIntegrationRailColumn = {
  id: string;
  title: string;
  width?: number;
  cell: ComponentType<LiveBoardIntegrationCellProps>;
};

/** Дефолт: Telegram-чат + email; страница может передать свой массив (добавить WhatsApp и т.д.). */
export const DEFAULT_LIVE_BOARD_INTEGRATION_RAIL: LiveBoardIntegrationRailColumn[] = [
  { id: "chat", title: "Chat", cell: ChatCell },
  { id: "email", title: "Email", cell: EmailCell },
];

/**
 * Собирает `ColumnDef[]` для липких колонок справа с корректными `widthsOfStickyColumnsToTheRight`.
 */
export const buildLiveBoardIntegrationRail = (
  actions: ColumnActions,
  columns: LiveBoardIntegrationRailColumn[] = DEFAULT_LIVE_BOARD_INTEGRATION_RAIL,
): ColumnDef<Dispatch>[] => {
  return columns.map((col) => {
    const width = col.width ?? LIVE_BOARD_INTEGRATION_COL_WIDTH;
    const Cell = col.cell;

    return {
      id: col.id,
      size: width,
      minSize: width,
      maxSize: width,
      enableResizing: false,
      enableSorting: false,
      enableHiding: false,
      meta: {
        // DataGridTable will compute sticky-end offsets by columnOrder/columnSizing.
        pinRight: true,
        disableColumnReorder: true,
        disableUserPinLeft: true,
        // Spreadsheet mode renders the same interactive cell (Chat/Email popup)
        // via a portal instead of an empty text cell.
        spreadsheetCell: true,
      },
      header: () => (
        <span className="flex w-full items-center justify-center text-center">{col.title}</span>
      ),
      cell: ({ row }) => <Cell row={row} actions={actions} />,
    } satisfies ColumnDef<Dispatch>;
  });
};
