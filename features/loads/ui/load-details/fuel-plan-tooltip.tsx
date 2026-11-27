"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

import type { FuelPlanHeader } from "../../model/fuel-plan";
import { formatGallons, formatMilesValue } from "./formatters";

export type { FuelPlanHeader };

/**
 * What the header's fuel pill says when you point at it: how the live plan
 * was computed, why it exists, what stretch of road it covers, and what it
 * expects to be left in the tank on arrival.
 *
 * Every figure is the plan's OWN header from `GET /trips/{uuid}/fuel-plan` —
 * what the backend computed when the plan was made — never a recompute.
 *
 * A tooltip rather than a card because Figma's header (3545:63904) is a title
 * and one pill; a second block there would be layout the design does not have.
 */
export function FuelPlanTooltip({
  children,
  header,
}: {
  children: React.ReactNode;
  header: FuelPlanHeader | null;
}) {
  if (!header) return <>{children}</>;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent className="max-w-80">
        <span className="flex flex-col gap-1">
          <span className="font-semibold">{header.tankAware ? "Tank-aware" : "Coverage only"}</span>
          <span>
            {header.tankAware
              ? "Planned against this truck's own tank reading, capacity and mpg, so the first stop is placed where this truck actually needs it."
              : "No tank reading was available, so the plan assumes a full tank: the stops cover the route but the first one's timing is a guess."}
          </span>
          {header.reasonLabel ? <span>{header.reasonLabel}</span> : null}
          <span className="flex flex-col gap-0.5 pt-1 tabular-nums">
            {/* A re-plan covers only the road ahead — without this the totals
                would read as the whole trip's fuel bill. */}
            {header.startRouteMiles != null ? (
              <span>
                Covers mile {formatMilesValue(header.startRouteMiles).replace(" mi", "")} to{" "}
                {formatMilesValue(header.routeTotalMiles)}
              </span>
            ) : null}
            {header.mpg != null ? <span>Planned at {header.mpg.toFixed(1)} mpg</span> : null}
            {header.startGallons != null ? (
              <span>Tank when planned: {formatGallons(header.startGallons)}</span>
            ) : null}
            {header.fuelAtDestination != null ? (
              <span
                /* Negative is a real answer — the route has a stretch the plan
                   could not cover — so it is surfaced as a warning rather than
                   clamped to zero, which would read as "arrives empty but
                   fine". */
                className={header.fuelAtDestination < 0 ? "text-accent-red" : undefined}
              >
                {header.fuelAtDestination < 0
                  ? `Short by ${formatGallons(Math.abs(header.fuelAtDestination))} before arrival`
                  : `Fuel left at destination: ${formatGallons(header.fuelAtDestination)}`}
              </span>
            ) : null}
          </span>
        </span>
      </TooltipContent>
    </Tooltip>
  );
}
