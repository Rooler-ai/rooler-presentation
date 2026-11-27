"use client";

import { TriangleAlert } from "lucide-react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

/**
 * Rides inside the ETA cell — or the Truck cell while the ETA column is
 * hidden (its default) — when the backend judges the row late
 * (`current_waypoint.on_time` false) — same in-cell-marker pattern as
 * `RouteDeviationBadge`, in the destructive red per the mock.
 *
 * Deliberately NOT part of the update-highlight signals: `on_time` recomputes
 * with every provider location sync (the whole fleet at once) and jitters at
 * the late/on-time boundary, so flashing it would light rows up in batches —
 * the icon just appears and disappears quietly.
 */
export function LateEtaBadge({ eta }: { eta?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className="flex shrink-0 items-center text-destructive"
          aria-label="Running late for the current stop"
        >
          <TriangleAlert className="size-4" strokeWidth={2} />
        </span>
      </TooltipTrigger>
      <TooltipContent side="top">
        {/* Outside the ETA cell (the Truck cell carries it while ETA is
            hidden) the tooltip names the ETA it is talking about. */}
        {eta
          ? `Running late — ETA ${eta} is past the current stop's window`
          : "Running late — the ETA is past the current stop's window"}
      </TooltipContent>
    </Tooltip>
  );
}
