import type { TruckUpdateVehicleType } from "@/shared/api/generated/models";
import { capitalize } from "@/shared/lib/format";

/**
 * The truck's `vehicle_type` — a tractor pulls a trailer, a straight truck
 * carries the load itself. One home for its values and labels: the truck's
 * Specifications card and edit form, the form's schema, and the load page's
 * "Routed as" line all read this, so the same truck is named the same way
 * everywhere. Keyed by the API's own enum — a value the backend adds fails
 * typecheck here until it has a label.
 */
export type VehicleType = NonNullable<TruckUpdateVehicleType>;

export const VEHICLE_TYPE_LABELS: Record<VehicleType, string> = {
  tractor: "Tractor",
  straight_truck: "Straight truck",
};

/** The known values, in the order the select offers them. */
export const VEHICLE_TYPE_VALUES = Object.keys(VEHICLE_TYPE_LABELS) as [
  VehicleType,
  ...VehicleType[],
];

export const VEHICLE_TYPE_OPTIONS: ReadonlyArray<{ value: VehicleType; label: string }> =
  VEHICLE_TYPE_VALUES.map((value) => ({ value, label: VEHICLE_TYPE_LABELS[value] }));

export const isVehicleType = (value: unknown): value is VehicleType =>
  typeof value === "string" && Object.hasOwn(VEHICLE_TYPE_LABELS, value);

/**
 * The label of a `vehicle_type` as read from the API (a loose string there).
 * A type this build has no label for is shown as words, not as `snake_case`;
 * `null` when unset or not a string.
 */
export const vehicleTypeLabel = (value: unknown): string | null => {
  if (typeof value !== "string" || !value.trim()) return null;
  if (isVehicleType(value)) return VEHICLE_TYPE_LABELS[value];
  const words = value.replace(/[_-]+/g, " ").trim().toLowerCase();
  return capitalize(words);
};
