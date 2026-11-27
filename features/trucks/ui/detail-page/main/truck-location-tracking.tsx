"use client";

import type { TelematicsRead, TruckRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { InfoGrid, type InfoGridItem } from "@/shared/ui";

import { compassDirection, fmtInt, fmtMinutes, titleCaseWord } from "@/shared/lib/telemetry-format";
import { IconMarkerPin01, IconNavigationPointer02 } from "@/shared/ui/icons";
import { VehicleMapSurface } from "@/shared/ui/vehicle-map-surface";

/** Design shows "--" for telemetry the gateway has not reported. */
const dash = "--";

const telemetryItems = (
  truck: TruckRead,
  telematics: TelematicsRead | null | undefined,
): InfoGridItem[] => [
  { label: "Current location", value: truck.current_location || dash, span: "full" },
  {
    label: "Motion state",
    value: truck.motion_state ? titleCaseWord(truck.motion_state) : dash,
  },
  {
    label: "Motion duration",
    value: truck.motion_duration == null ? dash : fmtMinutes(truck.motion_duration),
  },
  {
    label: "Gateway",
    value:
      truck.gateway_status === "connected" ? (
        <span className="text-primary">Connected</span>
      ) : truck.gateway_status ? (
        titleCaseWord(truck.gateway_status)
      ) : (
        dash
      ),
  },
  {
    label: "Odometer",
    value: telematics?.odometer == null ? dash : `${fmtInt(telematics.odometer)} mi`,
  },
  {
    label: "Fuel",
    value: telematics?.fuel_percentage == null ? dash : `${telematics.fuel_percentage}%`,
  },
  // Samsara-only — null for every other telematics provider.
  {
    label: "DEF",
    value: telematics?.def_percentage == null ? dash : `${telematics.def_percentage}%`,
  },
  {
    label: "Speed",
    value: telematics?.speed == null ? dash : `${Math.round(telematics.speed)} mph`,
  },
  // No MPG source yet — part of the truck-analytics backend ask.
  { label: "MPG", value: dash },
];

/**
 * Live-position pin. Stopped (no speed, or 0) → a plain dot: a heading arrow
 * pointing somewhere while parked reads as still moving, so there's nothing
 * to rotate towards. Moving → the halo-pulse pin with the trip map's rotating
 * navigation arrow (Figma 2926:75196) pointed at the truck's heading. This
 * replaces the old "Heading" / "Direction" text rows — the degrees and
 * compass letter still ride along as a hover title on the moving pin.
 */
function TruckPositionMarker({
  heading,
  speed,
}: {
  heading: number | null | undefined;
  speed: number | null | undefined;
}) {
  const isMoving = speed != null && speed > 0 && heading != null;

  if (!isMoving) {
    return (
      <span
        className="block size-3 rounded-full bg-label shadow-md ring-2 ring-white"
        title="Not moving"
      />
    );
  }

  return (
    <span className="relative flex h-11 w-11 items-center justify-center text-primary">
      <span className="absolute inset-0 rounded-full bg-current opacity-20" />
      <span
        className="absolute inset-0 animate-ping rounded-full bg-current opacity-25"
        style={{ animationDuration: "3s" }}
      />
      <span
        className="absolute inset-0 animate-ping rounded-full bg-current opacity-20"
        style={{ animationDuration: "3s", animationDelay: "1.5s" }}
      />
      <span
        className="relative flex size-7 items-center justify-center rounded-full bg-current shadow-md"
        title={`${Math.round(heading)}° ${compassDirection(heading)}`}
      >
        <IconNavigationPointer02
          className="size-4 fill-white text-white [&>path]:[stroke-width:2.5]"
          style={{ transform: `rotate(${heading}deg)` }}
          aria-hidden="true"
        />
      </span>
    </span>
  );
}

/**
 * "Location & tracking" card of the truck Main tab (Figma 5864:91548, the
 * round-icon header of the overview cards): the live map beside the 388px
 * telemetry grid, side by side once the card is wide enough. Telemetry is real
 * (`/trucks/{uuid}/telematics` + the TruckRead tracking fields); only MPG
 * awaits the analytics endpoint.
 */
export function TruckLocationTracking({
  truck,
  telematics,
  className,
}: {
  truck: TruckRead;
  telematics: TelematicsRead | null | undefined;
  className?: string;
}) {
  const latitude = telematics?.latitude ?? truck.current_lat ?? null;
  const longitude = telematics?.longitude ?? truck.current_long ?? null;

  return (
    <section className={cn("@container flex flex-col gap-3 bg-surface p-3", className)}>
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-tertiary">
          <IconMarkerPin01 className="size-5 text-label" aria-hidden="true" />
        </span>
        <h3 className="text-lg/6 font-semibold text-label">Location &amp; tracking</h3>
      </div>
      {/* Stretch row: the telemetry grid's natural height sets the row, the
          map fills it — the two stay equal even when a long location wraps. */}
      <div className="flex flex-col gap-2 @2xl:flex-row">
        <VehicleMapSurface
          latitude={latitude}
          longitude={longitude}
          marker={<TruckPositionMarker heading={telematics?.heading} speed={telematics?.speed} />}
          className="h-[343px] min-w-0 overflow-hidden rounded-2xl @2xl:h-auto @2xl:min-h-[343px] @2xl:flex-1"
        />
        <div className="min-w-0 @2xl:w-[388px] @2xl:shrink-0">
          <InfoGrid items={telemetryItems(truck, telematics)} className="h-full" />
        </div>
      </div>
    </section>
  );
}
