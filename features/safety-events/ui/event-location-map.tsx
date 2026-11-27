"use client";

import { ReportingBoundary } from "@/shared/ui";
import { MapShieldMarker, VehicleMapSurface } from "@/shared/ui/vehicle-map-surface";

/**
 * Where the event happened, as the safety shield pin in a 16px-radius card
 * (Figma 5949:98475) that fills the height its row gives it. The detail's
 * `latitude` / `longitude` are the first alert with a position; without both
 * the surface draws its own placeholder — the coordinates are for the map
 * only, never printed. The lazy surface brings its own `LazyBoundary`; a map
 * that throws once loaded is reported and stays in this frame.
 */
export function EventLocationMap({
  latitude,
  longitude,
}: {
  latitude: number | null | undefined;
  longitude: number | null | undefined;
}) {
  return (
    <div className="h-[200px] w-full overflow-hidden rounded-2xl border border-line bg-surface-card md:h-full">
      <ReportingBoundary name="safety-event-map" variant="compact">
        <VehicleMapSurface
          latitude={latitude ?? null}
          longitude={longitude ?? null}
          zoom={11}
          marker={<MapShieldMarker />}
          className="size-full rounded-2xl"
        />
      </ReportingBoundary>
    </div>
  );
}
