"use client";

import { TriangleAlert } from "lucide-react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

/**
 * FRONTEND-123: rides inside the Current Location cell (the location that's
 * off the line) the way the approval badge rides in the Status cell — an
 * in-cell marker, not a floating element or a dedicated column. That cell is
 * plain text with no hover CellActions overlay, so the tooltip stays within
 * the pointer's reach (the Truck cell's overlay would cover it). The row's
 * own yellow tint (`getRowClassName` on `LiveBoardTable`) is the primary
 * signal; the tooltip carries the only explanation available — the REST
 * snapshot doesn't say *why*, just the realtime `truck_deviation`
 * `off_route`/`rejoined` transition (see `patchTruckDeviation`).
 */
export function RouteDeviationBadge() {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className="flex size-4 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white"
          aria-label="Truck is off its dispatched route"
        >
          <TriangleAlert className="size-2.5" strokeWidth={3} />
        </span>
      </TooltipTrigger>
      <TooltipContent side="top">
        Off route — confirmed deviation from the dispatched line
      </TooltipContent>
    </Tooltip>
  );
}
