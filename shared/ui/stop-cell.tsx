"use client";

import type { MouseEvent } from "react";

import { cn } from "@/shared/lib/cn";
import { CellCopyButton, cellActionsOverlayBase } from "./cell-actions";

export interface StopCellProps {
  /** 1-based position of the stop on the load; omit to render no badge. */
  order?: number | null;
  /** Human place label — "City, ST", else the stop name. */
  address?: string | null;
  /** Scheduled date, already formatted; falsy or "—" hides the line. */
  date?: string | null;
  /** Pickup badges are green, delivery blue — the loads stop palette. */
  tone: "pickup" | "delivery";
  /** Copy the address (hover-revealed button); omitted = no copy affordance. */
  onCopy?: (e: MouseEvent) => void;
}

/**
 * A load stop in a table cell (Figma 736:15421/15427): a numbered badge next to
 * the address stacked over its scheduled date.
 *
 * Shared because three tables render the same thing off different row shapes —
 * AP settlement load lines, the AR available-loads picker and AR batch loads —
 * so callers pass primitives rather than their own stop type.
 */
export function StopCell({ order, address, date, tone, onCopy }: StopCellProps) {
  if (!address && order == null) {
    return <span className="text-muted-foreground">—</span>;
  }

  return (
    <div
      className={cn(
        "flex min-w-0 items-center gap-2.5",
        onCopy && address && "group/cell relative w-full pr-1",
      )}
    >
      {order != null ? (
        <span
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white",
            // Semantic stop palette, not the brand hue: pickup keeps green
            // after the primary→blue swap, mirroring the map pins.
            tone === "pickup" ? "bg-accent-green" : "bg-blue-600",
          )}
        >
          {order}
        </span>
      ) : null}
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium text-label">{address ?? "—"}</span>
        {date && date !== "—" ? (
          <span className="truncate text-xs text-label-tertiary">{date}</span>
        ) : null}
      </div>
      {onCopy && address ? (
        <div className={cellActionsOverlayBase}>
          <CellCopyButton onCopy={onCopy} ariaLabel="Copy address" />
        </div>
      ) : null}
    </div>
  );
}
