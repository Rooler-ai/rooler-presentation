"use client";

import { cn } from "@/shared/lib/cn";
import { MapRepairMarker, VehicleMapSurface } from "@/shared/ui/vehicle-map-surface";

import type { WorkOrderRead } from "../../model/types";

/**
 * "Location & tracking" card of the work order detail page (view mode, Figma
 * 6559:143809): the shop's geocoded pin on a bare Mapbox surface in a 229px
 * rounded frame. Where the *issue* is (`wo.location`) is a separate, unrelated
 * fact — it lives on the General card, not here; this card is only ever about
 * the shop's own pin. Edit mode swaps it for `WorkOrderLocationEditCard` (the
 * address fields).
 */
export function WorkOrderLocationSection({
  workOrder: wo,
  className,
}: {
  workOrder: WorkOrderRead;
  className?: string;
}) {
  return (
    <section className={cn("flex flex-col gap-3 bg-surface p-3", className)}>
      <h3 className="text-lg/6 font-semibold text-label">Location &amp; tracking</h3>
      <div className="relative h-[229px] w-full shrink-0 overflow-hidden rounded-2xl">
        <VehicleMapSurface
          latitude={wo.latitude ?? null}
          longitude={wo.longitude ?? null}
          zoom={9}
          className="h-full w-full rounded-2xl"
          marker={<MapRepairMarker />}
        />
      </div>
    </section>
  );
}
