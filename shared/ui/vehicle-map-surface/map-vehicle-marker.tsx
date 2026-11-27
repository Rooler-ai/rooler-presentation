/**
 * Where a truck is right now (Figma 1706:123878): a solid pin inside a
 * translucent halo, with two slow waves rippling out of it. Used by the truck
 * and trailer detail maps and by the load trip map, so a dispatcher reads the
 * same shape for "the truck is here" wherever they meet it.
 *
 * Anchored `center` by the map surface — the halo's middle is the coordinate,
 * not the tip of a teardrop. `MapLocationMarker` is the one for a plain place;
 * this one is only ever a vehicle.
 *
 * Lives outside the map surface file so importing it never drags
 * `react-map-gl` into an eager chunk.
 */
import { cn } from "@/shared/lib/cn";
import { IconMarkerPin01, IconNavigationPointer02 } from "@/shared/ui/icons";

export interface MapVehicleMarkerProps {
  /**
   * Degrees clockwise from north, when the feed gave one. `null`/omitted draws
   * the pin instead of an arrow — north is a real heading, not a shrug, so a
   * direction we do not know is never pointed anywhere.
   */
  heading?: number | null;
  /**
   * A reading too old to call current. Drawn **still**: the waves are the part
   * that claims "live", so they stop. The pin itself keeps its full colour —
   * a faded pin reads as a rendering glitch rather than as a fact about the
   * data, and it would make the same truck look different here than on its own
   * detail page. The age is on the marker's tooltip either way.
   */
  stale?: boolean;
  className?: string;
}

export function MapVehicleMarker({
  heading = null,
  stale = false,
  className,
}: MapVehicleMarkerProps) {
  return (
    <span
      className={cn("relative flex h-11 w-11 items-center justify-center text-primary", className)}
    >
      <span className="absolute inset-0 rounded-full bg-current opacity-20" />
      {stale ? null : (
        <>
          <span
            className="absolute inset-0 animate-ping rounded-full bg-current opacity-25"
            style={{ animationDuration: "3s" }}
          />
          <span
            className="absolute inset-0 animate-ping rounded-full bg-current opacity-20"
            style={{ animationDuration: "3s", animationDelay: "1.5s" }}
          />
        </>
      )}
      <span className="relative flex size-7 items-center justify-center rounded-full bg-current shadow-md">
        {heading === null ? (
          <IconMarkerPin01 className="size-4 text-white" aria-hidden="true" />
        ) : (
          /* Filled as well as stroked: the glyph is an outline, and inside a
             solid disc an unfilled arrow just shows the disc through itself. */
          <IconNavigationPointer02
            className="size-4 fill-white text-white"
            style={{ transform: `rotate(${heading}deg)` }}
            aria-hidden="true"
          />
        )}
      </span>
    </span>
  );
}
