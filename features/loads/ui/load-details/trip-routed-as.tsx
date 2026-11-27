"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

import { vehicleProfileFacts } from "../../lib/vehicle-profile";
import type { LoadTrip } from "../../model/types";

/**
 * "Routed as: Tractor · 13' 6" high · … · 80,000 lbs gross" — the truck and
 * trailer as the one vehicle this trip's route was planned for. A line under
 * the Trip Details strip rather than a tenth cell (the strip is a fixed row),
 * and nothing at all while the trip has no truck or none of it is recorded.
 */
export function TripRoutedAs({ profile }: { profile: LoadTrip["vehicle_profile"] }) {
  const facts = vehicleProfileFacts(profile);
  if (!facts.length) return null;

  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 px-3 text-xs leading-4 font-medium text-label-secondary">
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="cursor-default text-label-tertiary underline decoration-dotted underline-offset-4">
            Routed as
          </span>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs">
          The truck and trailer as one vehicle: the taller and wider of the two, lengths and axles
          added. The route is planned for it and the driver app checks road limits against it.
        </TooltipContent>
      </Tooltip>
      <span className="tabular-nums">{facts.join(" · ")}</span>
    </p>
  );
}
