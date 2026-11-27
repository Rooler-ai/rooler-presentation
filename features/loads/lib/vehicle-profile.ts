import type { VehicleProfileRead } from "@/shared/api/generated/models";
import { formatFeetInches } from "@/shared/lib/units";
import { vehicleTypeLabel } from "@/shared/lib/vehicle-type";

/**
 * `trip.vehicle_profile` — the truck and trailer as the one vehicle the route
 * was planned for — as short facts for the trip's "Routed as" line:
 * `["Tractor", "13' 6\" high", "8' 6\" wide", "73' 0\" long", "5 axles",
 * "62,000 lbs loaded", "80,000 lbs gross"]`.
 *
 * Only what is recorded: a null field is left out (the router skips that check
 * too), and a profile with nothing in it gives an empty list — the line is
 * then not shown at all.
 */

const intFmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

const positive = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;

const lbs = (value: unknown, suffix: string): string | null => {
  const weight = positive(value);
  return weight === null ? null : `${intFmt.format(Math.round(weight))} lbs ${suffix}`;
};

const dimension = (value: unknown, suffix: string): string | null => {
  const formatted = formatFeetInches(positive(value));
  return formatted ? `${formatted} ${suffix}` : null;
};

export function vehicleProfileFacts(profile: VehicleProfileRead | null | undefined): string[] {
  if (!profile) return [];
  const axles = positive(profile.axle_count);

  return [
    vehicleTypeLabel(profile.vehicle_type),
    dimension(profile.height_in, "high"),
    dimension(profile.width_in, "wide"),
    dimension(profile.length_in, "long"),
    axles === null ? null : `${intFmt.format(axles)} ${axles === 1 ? "axle" : "axles"}`,
    // Empty weights + this load's weight; the backend leaves it null unless all are known.
    lbs(profile.current_weight_lbs, "loaded"),
    lbs(profile.gross_weight_lbs, "gross"),
  ].filter((fact): fact is string => fact !== null);
}
