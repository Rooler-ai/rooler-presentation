import type { TripFuelPlanStop } from "../../model/fuel-plan";
import { formatStopAddress } from "./formatters";
import type { FuelStopPin } from "./trip-map-section";

/**
 * A plan's stops reduced to what a map pin needs. A stop the catalog never
 * geocoded can still be in the plan; it just cannot be a pin (its cost still
 * counts in the plan's own totals).
 */
export function toFuelStopPins(stops: TripFuelPlanStop[] | null | undefined): FuelStopPin[] {
  return (stops ?? [])
    .filter((stop) => stop.lat != null && stop.lng != null)
    .map((stop) => ({
      lat: stop.lat as number,
      lng: stop.lng as number,
      name: stop.station_name?.trim() || `Stop ${stop.stop_order + 1}`,
      action: stop.action,
      /* Both halves of the address are nullable — a stop whose catalog row was
         deleted, or that was never catalog-backed, still has city/state — so
         each piece drops out on its own rather than the whole line collapsing
         to a dash. */
      address: formatStopAddress(stop),
      routeMiles: stop.route_miles,
      gallons: stop.gallons,
      cost: stop.cost,
      /* No quoted price on this row. What was paid per gallon is the two
         numbers it *does* carry, divided — the same figure, not an estimate of
         one. Guarded because a zero-gallon stop is possible. */
      pricePerGallon: stop.gallons > 0 ? stop.cost / stop.gallons : null,
    }));
}
