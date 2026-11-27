import { formatMiles, capitalize } from "@/shared/lib/format";

/**
 * Mileage as it should be read off a truck.
 *
 * The API carries three fields: `odometer` (hand-entered), `current_odometer`
 * (the live telematics reading when there is one, else the hand-entered value)
 * and `current_odometer_source`. Always display `current_odometer` —
 * `odometer` alone is stale for any truck with an ELD.
 */
export const formatTruckOdometer = (value: string | null | undefined): string =>
  value === null || value === undefined || value === "" ? "—" : formatMiles(value);

/**
 * Where the reading came from, in the backend's own terms — worth showing
 * beside the figure: a hand-entry from three weeks ago and a live feed should
 * not look identical.
 *
 * A value we don't know yet is title-cased and shown as-is rather than
 * swallowed: a new source the backend starts sending should appear, not vanish.
 */
export const truckOdometerSourceLabel = (source: string | null | undefined): string => {
  if (!source) return "";
  return source
    .split("_")
    .map((word) => capitalize(word))
    .join(" ");
};
