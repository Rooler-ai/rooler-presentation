"use client";

import * as React from "react";
import { MapPin } from "lucide-react";

import { EntityLinkButton } from "@/shared/ui";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

import { TruckMotionIndicator } from "../truck-motion-indicator";

import { LateEtaBadge } from "./late-eta-badge";
import { RouteDeviationBadge } from "./route-deviation-badge";
import type { Dispatch } from "../../model/dispatch";
import type { ColumnActions } from "./types";

interface TruckCellProps {
  row: { original: Dispatch };
  actions: ColumnActions;
  /** The late marker moves here while the ETA column (its home) is hidden. */
  showLateEta?: boolean;
}

export const TruckCell = ({ row, actions, showLateEta = false }: TruckCellProps) => {
  const {
    truckNumber,
    truckId,
    truckMotionState,
    truckMotionDuration,
    currentLocation,
    routeDeviation,
    eta,
    onTime,
  } = row.original;
  const hasData = Boolean(truckNumber && truckNumber.trim() !== "");

  const locationIndicator = currentLocation ? (
    <Tooltip>
      <TooltipTrigger asChild>
        <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label="Location" />
      </TooltipTrigger>
      <TooltipContent>{currentLocation}</TooltipContent>
    </Tooltip>
  ) : null;

  const handleOpen = (e: React.MouseEvent) => {
    e.stopPropagation();
    actions.onOpenTruck(truckId);
  };

  // One left-aligned run — the location pin and the deviation badge trail the
  // number with a small gap rather than sitting flush against the cell's
  // right edge.
  return (
    <div className="flex w-full min-w-0 items-center gap-2 pr-2 text-sm">
      <TruckMotionIndicator state={truckMotionState} duration={truckMotionDuration} />
      {hasData ? (
        // The number itself is the link into the truck detail page — no
        // hover-revealed CellActions "Open" here: its overlay covered the
        // right edge and swallowed the deviation badge's tooltip.
        <EntityLinkButton onClick={handleOpen} ariaLabel="Open truck details">
          {truckNumber}
        </EntityLinkButton>
      ) : (
        <span className="text-muted-foreground">{truckNumber}</span>
      )}
      {locationIndicator}
      {routeDeviation ? <RouteDeviationBadge /> : null}
      {showLateEta && eta && !onTime ? <LateEtaBadge eta={eta} /> : null}
    </div>
  );
};
