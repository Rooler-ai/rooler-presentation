import { z } from "zod";

import { VEHICLE_TYPE_VALUES } from "@/shared/lib/vehicle-type";

import { isValidVehicleYear, vehicleYearMessage } from "./vehicle-year";
import { optionalIntUpTo, optionalNonNegativeInt, triStateField } from "./vehicle-spec-fields";

/**
 * Truck detail page edit mode — the sidebar "Truck details" form. All fields
 * draft-friendly: empty string = "not set", cleared into `null` by the
 * feature's diff mapper (features/trucks/lib/truck-edit-forms.ts).
 */

const optionalTrimmed = z.string().trim();

// Same bound the create wizard applies: 1900 through the current calendar
// year, never a future one.
const optionalYear = z
  .string()
  .trim()
  .refine(isValidVehicleYear, { error: () => vehicleYearMessage() });

export const editTruckDetailsFormSchema = z.object({
  truck_number: z.string().trim().min(1, "Truck number is required"),
  make: optionalTrimmed,
  model: optionalTrimmed,
  year: optionalYear,
  vin: optionalTrimmed,
  plate_number: optionalTrimmed,
  color: optionalTrimmed,
  /** "" | TruckStatus enum value. */
  status: optionalTrimmed,
});

export type EditTruckDetailsFormValues = z.infer<typeof editTruckDetailsFormSchema>;

const optionalNonNegativeNumber = z
  .string()
  .trim()
  .refine(
    (value) => value === "" || (Number.isFinite(Number(value)) && Number(value) >= 0),
    "Enter a valid number",
  );

/**
 * Ownership card form → the `ownership` upsert block of `PATCH /trucks/{uuid}`
 * (BAC-307). `owner_name` is resolved server-side from the title holder and is
 * NOT here. Creating the record requires an `ownership_type` — enforced by the
 * edit controller, since an untouched empty form must stay submittable. The
 * title holder is a record for `driver` ("Owner operator") and `vendor`: the
 * backend refuses those types without their uuid, so the form asks first.
 */
export const editTruckOwnershipFormSchema = z
  .object({
    /** "" | OwnershipType (company / driver / vendor / other). */
    ownership_type: optionalTrimmed,
    /** The owning driver — required by `driver`, ignored by the mapper otherwise. */
    owner_driver_uuid: optionalTrimmed,
    /** The owning vendor — required by `vendor`, ignored by the mapper otherwise. */
    owner_vendor_uuid: optionalTrimmed,
    owner_company_name: optionalTrimmed,
    owner_company_mc_number: optionalTrimmed,
    /** Miles at acquisition — the card's "Pickup odometer". */
    acquisition_odometer: optionalNonNegativeNumber,
    primary_warranty_expires_on: optionalTrimmed,
    secondary_warranty_expires_on: optionalTrimmed,
    notes: optionalTrimmed,
  })
  .superRefine((values, ctx) => {
    if (values.ownership_type === "driver" && values.owner_driver_uuid === "") {
      ctx.addIssue({
        code: "custom",
        path: ["owner_driver_uuid"],
        message: "Pick the owner operator who holds the title",
      });
    }
    if (values.ownership_type === "vendor" && values.owner_vendor_uuid === "") {
      ctx.addIssue({
        code: "custom",
        path: ["owner_vendor_uuid"],
        message: "Pick the vendor who holds the title",
      });
    }
  });

export type EditTruckOwnershipFormValues = z.infer<typeof editTruckOwnershipFormSchema>;

/**
 * Assignment card form (BAC-307): the primary driver rides the atomic
 * `POST /trucks/{uuid}/assign-driver` / `unassign-driver` pair, the fleet
 * manager rides `fleet_manager_uuid` on the truck PATCH. Dates/miles/location
 * are the read-only vehicle-history journal and the co-driver follows the
 * driver pairing — none of them edit here.
 *
 * `home_site_uuid` is where the truck parks: one of its company's active
 * parking sites, on the truck PATCH (`null` clears; the backend answers 422
 * for any other site or a pool truck).
 */
export const editTruckAssignmentFormSchema = z.object({
  primary_driver_uuid: optionalTrimmed,
  fleet_manager_uuid: optionalTrimmed,
  home_site_uuid: optionalTrimmed,
});

export type EditTruckAssignmentFormValues = z.infer<typeof editTruckAssignmentFormSchema>;

/**
 * The truck's `vehicle_type` select. `""` is a truck that has none; "unset" is
 * the select's own "Not set" option (a select cannot hold an empty value), and
 * the diff mapper sends both as `null` — the backend then reads the type from
 * the body type.
 */
export const TRUCK_VEHICLE_TYPE_UNSET = "unset";

/**
 * Specifications + Aerodynamics cards form → the flat HERE truck-legal routing
 * fields, plus the §35 cab / registered weight / in-service date, on
 * `PATCH /trucks/{uuid}` (no nested block, unlike Ownership). Every figure but
 * the fuel tank is a whole number on the API.
 */
export const editTruckSpecificationsFormSchema = z.object({
  fuel_tank_capacity: optionalNonNegativeNumber,
  /** tractor (pulls a trailer) or straight truck. */
  vehicle_type: z.enum(["", ...VEHICLE_TYPE_VALUES, TRUCK_VEHICLE_TYPE_UNSET]),
  gross_weight_lbs: optionalNonNegativeInt,
  /** Curb weight, empty. */
  empty_weight_lbs: optionalIntUpTo(200_000, "lbs"),
  /** The heaviest load on any one axle. */
  weight_per_axle_lbs: optionalIntUpTo(100_000, "lbs"),
  /** Overall height, including the roof fairing. */
  height_in: optionalNonNegativeInt,
  width_in: optionalNonNegativeInt,
  length_in: optionalNonNegativeInt,
  axle_count: optionalNonNegativeInt,
  tire_count: optionalIntUpTo(255),
  /** "" | "sleeper" | "day_cab" — "Tractor, sleeper" in the header is body type + cab. */
  cab_type: optionalTrimmed,
  /**
   * The declared weight for IRP / KYU / New Mexico / Form 2290 (a 2290 is
   * needed from 55,000 lbs) — not the GVWR above. Whole pounds, 0–200,000.
   */
  registered_weight_lbs: optionalIntUpTo(200_000, "lbs"),
  /** YYYY-MM-DD — "In service since Feb 2023". */
  in_service_on: optionalTrimmed,
  /** Aerodynamics: roof fairing / wind deflector fitted (it counts into `height_in`). */
  has_roof_fairing: triStateField,
});

export type EditTruckSpecificationsFormValues = z.infer<typeof editTruckSpecificationsFormSchema>;
