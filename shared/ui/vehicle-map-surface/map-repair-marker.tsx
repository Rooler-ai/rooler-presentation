/**
 * Work-order pin: a red wrench in a translucent halo — same shape as
 * `MapShieldMarker`, swapped for the repair domain. Pass via
 * `VehicleMapSurface`'s `marker` slot on the work order detail map. Lives
 * outside the map surface file so importing it never drags `react-map-gl`
 * into an eager chunk.
 */
import { IconTool01 } from "@/shared/ui/icons";

export function MapRepairMarker() {
  return (
    <div className="flex items-center rounded-full bg-accent-red/20 p-2">
      <div className="flex size-7 items-center justify-center rounded-full bg-accent-red">
        <IconTool01 className="size-4 text-white" aria-hidden="true" />
      </div>
    </div>
  );
}
