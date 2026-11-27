"use client";

import type { TelematicsRead } from "@/shared/api/generated/models";
import { compassDirection, fmtMinutes, titleCaseWord } from "@/shared/lib/telemetry-format";
import { InfoGrid, type InfoGridItem } from "@/shared/ui";
import { VehicleMapSurface } from "@/shared/ui/vehicle-map-surface";

/** Design shows "--" for telemetry the gateway has not reported. */
const dash = "--";

/**
 * Every row reads the telematics snapshot rather than the handful of fields
 * `TrailerRead` now denormalizes for the list: only this endpoint carries fuel,
 * speed and heading, and mixing the two sources would date half the grid
 * differently. Odometer and MPG have no trailer source at all (odometer is
 * tractor-only; MPG awaits the analytics endpoint), so they stay dashed and are
 * kept only because the design draws the same grid.
 */
const telemetryItems = (telematics: TelematicsRead | null | undefined): InfoGridItem[] => {
  const heading = telematics?.heading;

  return [
    { label: "Current location", value: telematics?.location || dash, span: "full" },
    {
      label: "Motion state",
      value: telematics?.motion_state ? titleCaseWord(telematics.motion_state) : dash,
    },
    {
      label: "Motion duration",
      value: telematics?.motion_duration == null ? dash : fmtMinutes(telematics.motion_duration),
    },
    {
      label: "Gateway",
      value:
        telematics?.gateway_status === "connected" ? (
          <span className="text-primary">Connected</span>
        ) : telematics?.gateway_status ? (
          titleCaseWord(telematics.gateway_status)
        ) : (
          dash
        ),
    },
    { label: "Odometer", value: dash },
    {
      label: "Fuel",
      value: telematics?.fuel_percentage == null ? dash : `${telematics.fuel_percentage}%`,
    },
    {
      label: "Speed",
      value: telematics?.speed == null ? dash : `${Math.round(telematics.speed)} mph`,
    },
    { label: "Heading", value: heading == null ? dash : `${Math.round(heading)}°` },
    { label: "MPG", value: dash },
    {
      label: "Direction",
      value: heading == null ? dash : compassDirection(heading),
      span: "full",
    },
  ];
};

/**
 * "Location & tracking" card of the trailer Main tab (Figma 2044:164505): the
 * live map beside the telemetry grid — the truck card's twin, reading
 * `/trailers/{uuid}/telematics`.
 */
export function TrailerLocationTracking({
  telematics,
}: {
  telematics: TelematicsRead | null | undefined;
}) {
  return (
    <section className="@container flex flex-col gap-2 bg-surface p-3">
      <h3 className="text-lg/6 font-semibold text-label">Location &amp; tracking</h3>
      {/* Stretch row: the telemetry grid's natural height sets the row, the
          map fills it — the two stay equal even when a long location wraps. */}
      <div className="flex flex-col gap-2 @4xl:flex-row">
        <VehicleMapSurface
          latitude={telematics?.latitude ?? null}
          longitude={telematics?.longitude ?? null}
          className="h-[343px] min-w-0 overflow-hidden rounded-2xl @4xl:h-auto @4xl:min-h-[343px] @4xl:flex-[2]"
        />
        <div className="min-w-0 @4xl:flex-1">
          <InfoGrid items={telemetryItems(telematics)} className="h-full" />
        </div>
      </div>
    </section>
  );
}
