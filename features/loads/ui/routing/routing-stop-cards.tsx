"use client";

import { Fragment } from "react";

import { cn } from "@/shared/lib/cn";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconContainer, IconMarkerPin04 } from "@/shared/ui/icons";

import type { Waypoint } from "../../model/types";
import { dash, formatScheduled } from "../load-details/formatters";

/**
 * Dashed connector between two stop cards (Figma 5301:93583) — a 22px dashed
 * line capped with an arrowhead on both ends, both pointing right.
 */
function StopArrow() {
  return (
    <svg
      width="22"
      height="6"
      viewBox="0 0 22 6"
      fill="none"
      aria-hidden
      className="shrink-0 text-accent-blue"
    >
      <path d="M0 0.11L5 2.5L0 4.89Z" fill="currentColor" />
      <line
        x1="2.75"
        y1="2.5"
        x2="17"
        y2="2.5"
        stroke="currentColor"
        strokeLinecap="round"
        strokeDasharray="1.83 1.83"
      />
      <path d="M17 0.11L22 2.5L17 4.89Z" fill="currentColor" />
    </svg>
  );
}

function StopCard({
  waypoint,
  index,
  selected,
  onSelect,
}: {
  waypoint: Waypoint;
  /** Position in the whole trip — the number its map pin carries. */
  index: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const isPickup = waypoint.type === "pickup";
  const rawAddress = waypoint.place?.full_address || waypoint.place?.display_name;
  const address = dash(rawAddress);
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      // min-w-0 lets a long address truncate instead of widening the row.
      // The selection shows on the map's pin, not on the card (Figma).
      className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl border border-line bg-surface-card p-3 text-left"
    >
      <span
        className={cn(
          "flex size-7 shrink-0 items-center justify-center rounded-full text-sm leading-5 font-bold text-white",
          /* Same two colours as the map pins — the card and the pin for one
             stop have to be the same thing at a glance. */
          isPickup ? "bg-accent-orange" : "bg-accent-blue",
        )}
      >
        {index + 1}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              "flex shrink-0 items-center gap-1.5 text-sm leading-5 font-medium",
              isPickup ? "text-accent-orange" : "text-accent-blue",
            )}
          >
            {isPickup ? (
              <IconContainer className="size-4" />
            ) : (
              <IconMarkerPin04 className="size-4" />
            )}
            {isPickup ? "Pickup" : "Dropoff"}
          </span>
          <span aria-hidden className="h-2.5 w-px shrink-0 bg-line" />
          <span className="truncate text-[13px] leading-4.5 font-medium text-label-tertiary">
            {formatScheduled(waypoint.scheduled_start_date, waypoint.scheduled_start_time)}
          </span>
        </span>
        {rawAddress ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="truncate text-[13px] leading-4.5 font-medium text-label">
                {address}
              </span>
            </TooltipTrigger>
            <TooltipContent className="max-w-70">{address}</TooltipContent>
          </Tooltip>
        ) : (
          <span className="truncate text-[13px] leading-4.5 font-medium text-label">{address}</span>
        )}
      </span>
    </button>
  );
}

export interface RoutingStopCardsProps {
  waypoints: Waypoint[];
  selectedUuid: string | null;
  onSelect: (uuid: string) => void;
}

/**
 * The trip's first and last stop under the Calculator (Figma 5301:93571),
 * joined by a dashed arrow. Stops in between are left out — the map still pins
 * every one — and the two cards keep their trip numbers, so a 4-stop trip
 * reads 1 → 4. Picking one lights its pin on the map.
 */
export function RoutingStopCards({ waypoints, selectedUuid, onSelect }: RoutingStopCardsProps) {
  const lastIndex = waypoints.length - 1;
  const shown = lastIndex > 0 ? [0, lastIndex] : lastIndex === 0 ? [0] : [];
  return (
    <div className="flex shrink-0 items-center gap-2">
      {shown.map((index, position) => {
        const waypoint = waypoints[index]!;
        return (
          <Fragment key={waypoint.uuid}>
            {position > 0 ? <StopArrow /> : null}
            <StopCard
              waypoint={waypoint}
              index={index}
              selected={waypoint.uuid === selectedUuid}
              onSelect={() => onSelect(waypoint.uuid)}
            />
          </Fragment>
        );
      })}
    </div>
  );
}
