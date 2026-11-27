"use client";

import type { ReactNode } from "react";

import { Spinner } from "@/shared/ui/components/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconClock, IconInfoCircle, IconRoute } from "@/shared/ui/icons";

import type { RouteOptionRead, RoutePreviewResponse } from "../../api/trip-route";
import type { Waypoint } from "../../model/types";
import { formatDurationHms, formatMilesExact } from "../load-details/formatters";
import type { DriverPin, FuelStopPin, RoutePreviewLine } from "../load-details/trip-map-section";
import { TripMapSection } from "../load-details/trip-map-section.lazy";

/** One `label / icon value` readout of the strip over the map (Figma 5277:92396). */
function Readout({
  label,
  info,
  icon,
  value,
}: {
  label: string;
  info?: ReactNode;
  icon: ReactNode;
  value: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="flex items-center gap-1 text-sm leading-5 font-medium whitespace-nowrap text-label-tertiary">
        {label}
        {info ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="cursor-default text-label-tertiary">
                <IconInfoCircle className="size-3.5" />
              </span>
            </TooltipTrigger>
            <TooltipContent className="max-w-72">{info}</TooltipContent>
          </Tooltip>
        ) : null}
      </span>
      <span className="flex items-center gap-1.5 text-base leading-5.5 font-semibold whitespace-nowrap text-label">
        {icon}
        {value}
      </span>
    </div>
  );
}

function ReadoutDivider() {
  return <span aria-hidden className="w-px self-stretch bg-line" />;
}

export interface RoutingRouteCardProps {
  preview: RoutePreviewResponse | undefined;
  route: RouteOptionRead | null;
  fetching: boolean;
  waypoints: Waypoint[];
  selectedWaypoint: Waypoint | null;
  onSelectWaypoint: (uuid: string) => void;
  routeLines: RoutePreviewLine[];
  fuelStops: FuelStopPin[];
  /** The trip's truck, from its ELD snapshot — where the deadhead starts. */
  truck?: DriverPin | null;
  provider: string;
}

/**
 * The map card of the Routing page (Figma 5277:92183): Deadhead, Loaded mile
 * and Duration over a 280px map of every route option.
 *
 * Deadhead comes first because the truck drives it first — empty, from where
 * it is now to the pickup — and it is the same for every option, so it does
 * not change with the Route N tab.
 */
export function RoutingRouteCard({
  preview,
  route,
  fetching,
  waypoints,
  selectedWaypoint,
  onSelectWaypoint,
  routeLines,
  fuelStops,
  truck,
  provider,
}: RoutingRouteCardProps) {
  const savedDeadhead = preview?.saved?.deadhead_miles;
  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl bg-surface-card">
      <div className="flex items-center gap-4 rounded-t-2xl border border-b-0 border-line p-3">
        <Readout
          label="Deadhead"
          icon={<IconRoute className="size-4 shrink-0 text-accent-blue" />}
          value={formatMilesExact(preview?.deadhead_miles)}
          info={
            <>
              The driver&apos;s current position to pickup, computed for this preview — not the
              figure stored at the last save
              {savedDeadhead != null
                ? ` (${formatMilesExact(savedDeadhead)}), which may be older than the truck's position.`
                : "."}
              {preview && preview.deadhead_miles == null
                ? " Blank here means no primary driver, or their last position is unknown."
                : ""}
            </>
          }
        />
        <ReadoutDivider />
        <Readout
          label="Loaded mile"
          icon={<IconRoute className="size-4 shrink-0 text-accent-blue" />}
          value={formatMilesExact(route?.loaded_miles)}
        />
        <ReadoutDivider />
        <Readout
          label="Duration"
          icon={<IconClock className="size-4 shrink-0 text-accent-blue" />}
          value={route ? formatDurationHms(route.duration_minutes) : "—"}
        />
        {fetching ? <Spinner className="ml-auto size-4" /> : null}
      </div>
      {/* Frameless: this card owns the corners. The map controls stay — the
          basemap, traffic and provider plate are the shared map's own. */}
      <TripMapSection
        frameless
        heightClassName="h-70"
        stopReadout={false}
        waypoints={waypoints}
        selectedWaypoint={selectedWaypoint}
        onSelectWaypoint={onSelectWaypoint}
        routeLines={routeLines}
        fuelStops={fuelStops}
        driver={truck}
        provider={provider}
      />
    </div>
  );
}
