"use client";

import { useMemo } from "react";

import { SortableOrderList, type SortableOrderListItem } from "@/shared/ui";

import type { LiveBoardStatusOrder } from "../hooks/use-live-board-status-order";
import { getStatusInfo } from "../model/status-config";
import { getStatusColor, StatusDot } from "./status-select";

/**
 * "Status order" page of Table Settings: drag the statuses into the order the
 * board should list them (Reset restores the default). State comes from
 * `useLiveBoardStatusOrder` so the grid and this page share one source.
 */
export function StatusOrderSettings({ order, isDefault, setOrder, reset }: LiveBoardStatusOrder) {
  const items = useMemo<SortableOrderListItem[]>(
    () =>
      order.map((status) => ({
        id: status,
        label: getStatusInfo(status).label,
        // The same colour the Status cell paints, so the list reads as the board.
        leading: <StatusDot color={getStatusColor(status)} />,
      })),
    [order],
  );

  return (
    <>
      <div className="mb-1 flex items-center justify-between gap-2 px-3 text-xs">
        <span className="text-muted-foreground">Rows are listed in this order</span>
        <button
          type="button"
          onClick={reset}
          disabled={isDefault}
          className="font-medium text-primary hover:underline disabled:pointer-events-none disabled:text-muted-foreground/60"
        >
          Reset
        </button>
      </div>
      <SortableOrderList items={items} onReorder={setOrder} ariaLabel="Status order" />
    </>
  );
}
