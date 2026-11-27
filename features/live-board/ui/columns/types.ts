import type { ComponentType, ReactNode } from "react";

import type { Dispatch } from "../../model/dispatch";

export type TelegramAttributeLike = { entity_id: string | number };
export type EmailGrantLike = { state?: string };

/** Shell that opens the email feature for a load; injected at app level to avoid `features/* → features/*`. */
export type EmailForLoad = ComponentType<{
  loadUuid: string;
  children: ReactNode;
}>;

/** Unread dot over chat icon; injected at app/widget level so live-board does not import telegram feature. */
export type TelegramUnreadForEntityIds = ComponentType<{
  entityIds: number[];
}>;

export interface ColumnActions {
  onOpenLoad: (id: string) => void;
  onOpenTruck: (id: string) => void;
  onOpenTrailer: (id: string) => void;
  onCopyText: (text: string, title: string) => void;
  getAttributesByDriver: (driverId: string) => TelegramAttributeLike[];
  hasReceivedEmailAttributes: boolean;
  emailGrants: EmailGrantLike[];
  emailForLoad: EmailForLoad;
  telegramUnreadForEntityIds: TelegramUnreadForEntityIds;
  /** Инъекция UI чата (widget → `@/features/telegram`), см. `DispatchChatCell`. */
  dispatchChatCell: DispatchChatCell;
}

/** Ячейка Telegram-чата в строке dispatch; инъекция с app/widget — без `live-board` → другой фичи. */
export type DispatchChatCellProps = {
  row: { original: Dispatch };
  actions: Pick<ColumnActions, "getAttributesByDriver" | "telegramUnreadForEntityIds">;
};

export type DispatchChatCell = ComponentType<DispatchChatCellProps>;

/**
 * One row's week in the week column — the day cells and the driver's event
 * cards. Injected at app level (a widget composing `@/features/calendar`), so
 * live-board does not import the calendar feature.
 */
export type WeekEventsCellProps = {
  row: Dispatch;
  /** The board's week, Monday first — the same days the column header names. */
  days: Date[];
};

export type WeekEventsCell = ComponentType<WeekEventsCellProps>;
