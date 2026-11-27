import { z } from "zod";

import { isValidVehicleYear, vehicleYearMessage } from "./vehicle-year";
import { optionalIntUpTo, triStateField } from "./vehicle-spec-fields";

/**
 * Trailer detail page edit mode — the sidebar "Trailer details" form. All
 * fields draft-friendly: empty string = "not set", cleared into `null` by the
 * feature's diff mapper (features/trailers/lib/trailer-edit-forms.ts).
 *
 * The truck's twin, minus the cards a trailer has no backend for (no
 * `fleet_manager_uuid`, no assign-/unassign-driver pair) and plus `state`,
 * which `TrailerUpdate` carries.
 */

const optionalTrimmed = z.string().trim();

// Same bound the create wizard applies: 1900 through the current calendar
// year, never a future one.
const optionalYear = z
  .string()
  .trim()
  .refine(isValidVehicleYear, { error: () => vehicleYearMessage() });

export const editTrailerDetailsFormSchema = z.object({
  trailer_number: z.string().trim().min(1, "Trailer number is required"),
  make: optionalTrimmed,
  model: optionalTrimmed,
  year: optionalYear,
  vin: optionalTrimmed,
  plate_number: optionalTrimmed,
  // Backend takes only a valid 2-letter US code (invalid → 422).
  state: optionalTrimmed.refine(
    (value) => value === "" || /^[A-Za-z]{2}$/.test(value),
    "2-letter state code",
  ),
  color: optionalTrimmed,
  /** "" | TrailerStatus enum value. */
  status: optionalTrimmed,
});

export type EditTrailerDetailsFormValues = z.infer<typeof editTrailerDetailsFormSchema>;

/**
 * Assignment card form (BAC-320): the primary driver rides the atomic
 * `POST /trailers/{uuid}/assign-driver` / `unassign-driver` pair, the fleet
 * manager rides `fleet_manager_uuid` on the trailer PATCH.
 *
 * Dates/miles/location are the read-only vehicle-history journal and the
 * co-driver follows the driver pairing; none of them edit here, same as the
 * truck's.
 *
 * `home_site_uuid` is where the trailer parks: one of its company's active
 * parking sites (`null` clears; 422 for any other site or a pool trailer).
 */
export const editTrailerAssignmentFormSchema = z.object({
  primary_driver_uuid: optionalTrimmed,
  fleet_manager_uuid: optionalTrimmed,
  home_site_uuid: optionalTrimmed,
});

export type EditTrailerAssignmentFormValues = z.infer<typeof editTrailerAssignmentFormSchema>;

/**
 * Specifications + Aerodynamics cards form → the flat spec fields of
 * `PATCH /trailers/{uuid}`: what routing and the driver app's road alerts
 * judge the rig against. Whole inches / pounds, bounded as the API bounds
 * them; empty = not set (→ `null`).
 */
export const editTrailerSpecificationsFormSchema = z.object({
  height_in: optionalIntUpTo(2_000, "in"),
  width_in: optionalIntUpTo(2_000, "in"),
  length_in: optionalIntUpTo(12_000, "in"),
  axle_count: optionalIntUpTo(20),
  tire_count: optionalIntUpTo(255),
  /** Curb weight, empty. */
  empty_weight_lbs: optionalIntUpTo(200_000, "lbs"),
  /** Kingpin to the centre of the rear axle group — California and Idaho restrict on it. */
  kingpin_to_rear_axle_in: optionalIntUpTo(12_000, "in"),
  /** Aerodynamics: side skirts fitted. */
  has_side_skirts: triStateField,
  /** Aerodynamics: rear tail fairing ("boat tail") fitted — not counted into `length_in`. */
  has_tail_fairing: triStateField,
});

export type EditTrailerSpecificationsFormValues = z.infer<
  typeof editTrailerSpecificationsFormSchema
>;
