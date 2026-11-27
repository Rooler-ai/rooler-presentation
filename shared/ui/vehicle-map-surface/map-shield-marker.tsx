/**
 * Safety-domain incident pin (Figma 2210:179325): a red shield in a
 * translucent halo. Pass via `VehicleMapSurface`'s `marker` slot — the
 * inspection and claim detail maps. Lives outside the map surface file so
 * importing it never drags `react-map-gl` into an eager chunk.
 */
import { IconShield02 } from "@/shared/ui/icons";

export function MapShieldMarker() {
  return (
    <div className="flex items-center rounded-full bg-accent-red/20 p-2">
      <div className="flex size-7 items-center justify-center rounded-full bg-accent-red">
        <IconShield02 className="size-4 text-white" aria-hidden="true" />
      </div>
    </div>
  );
}
