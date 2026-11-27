/**
 * Record ⇄ form-values mapper and Save-time diff builder for the truck detail
 * page's edit mode — same convention as the driver page's
 * `features/drivers/lib/driver-edit-forms.ts`: Save only sends fields that
 * actually changed.
 */

import type {
  OwnershipType,
  TruckRead,
  TruckStatus,
  TruckUpdate,
  TruckUpdateCabType,
  TruckUpdateVehicleType,
  VehicleOwnershipUpdate,
} from "@/shared/api/generated/models";
import { fromTriState, toTriState } from "@/shared/lib/tri-state";
import { isVehicleType } from "@/shared/lib/vehicle-type";
import type {
  EditTruckAssignmentFormValues,
  EditTruckDetailsFormValues,
  EditTruckOwnershipFormValues,
  EditTruckSpecificationsFormValues,
} from "@/shared/schemas";

const orNull = (value: string): string | null => (value === "" ? null : value);

/** `""` ⇄ null-ish source comparison: both empty means unchanged. */
const changed = (current: string | null | undefined, next: string) => (current ?? "") !== next;

export const toTruckDetailsFormValues = (truck: TruckRead): EditTruckDetailsFormValues => ({
  truck_number: truck.truck_number ?? "",
  make: truck.make ?? "",
  model: truck.model ?? "",
  year: truck.year == null ? "" : String(truck.year),
  vin: truck.vin ?? "",
  plate_number: truck.plate_number ?? "",
  color: truck.color ?? "",
  status: truck.status ?? "",
});

export const diffTruckDetailsValues = (
  truck: TruckRead,
  values: EditTruckDetailsFormValues,
): TruckUpdate => {
  const patch: TruckUpdate = {};
  if (changed(truck.truck_number, values.truck_number)) patch.truck_number = values.truck_number;
  if (changed(truck.make, values.make)) patch.make = orNull(values.make);
  if (changed(truck.model, values.model)) patch.model = orNull(values.model);
  const currentYear = truck.year == null ? "" : String(truck.year);
  if (values.year !== currentYear) {
    patch.year = values.year === "" ? null : Number(values.year);
  }
  if (changed(truck.vin, values.vin)) patch.vin = orNull(values.vin);
  if (changed(truck.plate_number, values.plate_number)) {
    patch.plate_number = orNull(values.plate_number);
  }
  if (changed(truck.color, values.color)) patch.color = orNull(values.color);
  if (values.status !== "" && values.status !== truck.status) {
    patch.status = values.status as TruckStatus;
  }
  return patch;
};

export const isEmptyPatch = (patch: object): boolean => Object.keys(patch).length === 0;

// ── Ownership (the `ownership` upsert block of the truck PATCH, BAC-307) ─────

export const toOwnershipFormValues = (truck: TruckRead): EditTruckOwnershipFormValues => {
  const ownership = truck.ownership;
  return {
    ownership_type: ownership?.ownership_type ?? "",
    owner_driver_uuid: ownership?.owner_driver?.uuid ?? "",
    owner_vendor_uuid: ownership?.owner_vendor?.uuid ?? "",
    owner_company_name: ownership?.owner_company_name ?? "",
    owner_company_mc_number: ownership?.owner_company_mc_number ?? "",
    acquisition_odometer:
      ownership?.acquisition_odometer == null ? "" : String(ownership.acquisition_odometer),
    primary_warranty_expires_on: ownership?.primary_warranty_expires_on ?? "",
    secondary_warranty_expires_on: ownership?.secondary_warranty_expires_on ?? "",
    notes: ownership?.notes ?? "",
  };
};

/** Partial `ownership` block — only the keys that changed (upsert semantics). */
export const diffOwnershipValues = (
  truck: TruckRead,
  values: EditTruckOwnershipFormValues,
): VehicleOwnershipUpdate => {
  const source = toOwnershipFormValues(truck);
  const patch: VehicleOwnershipUpdate = {};
  if (values.ownership_type !== "" && values.ownership_type !== source.ownership_type) {
    patch.ownership_type = values.ownership_type as OwnershipType;
  }
  // The title holder belongs to its type: `driver` carries the driver, `vendor`
  // the vendor, and the backend refuses either uuid under any other type — so
  // a type change away from them clears the one it leaves behind (→ null).
  const type = values.ownership_type || source.ownership_type;
  const ownerDriver = type === "driver" ? values.owner_driver_uuid : "";
  const ownerVendor = type === "vendor" ? values.owner_vendor_uuid : "";
  if (ownerDriver !== source.owner_driver_uuid) patch.owner_driver_uuid = orNull(ownerDriver);
  if (ownerVendor !== source.owner_vendor_uuid) patch.owner_vendor_uuid = orNull(ownerVendor);
  if (values.owner_company_name !== source.owner_company_name) {
    patch.owner_company_name = orNull(values.owner_company_name);
  }
  if (values.owner_company_mc_number !== source.owner_company_mc_number) {
    patch.owner_company_mc_number = orNull(values.owner_company_mc_number);
  }
  if (values.acquisition_odometer !== source.acquisition_odometer) {
    patch.acquisition_odometer =
      values.acquisition_odometer === "" ? null : Number(values.acquisition_odometer);
  }
  if (values.primary_warranty_expires_on !== source.primary_warranty_expires_on) {
    patch.primary_warranty_expires_on = orNull(values.primary_warranty_expires_on);
  }
  if (values.secondary_warranty_expires_on !== source.secondary_warranty_expires_on) {
    patch.secondary_warranty_expires_on = orNull(values.secondary_warranty_expires_on);
  }
  if (values.notes !== source.notes) patch.notes = orNull(values.notes);
  return patch;
};

// ── Assignment (primary driver + fleet manager, BAC-307) ─────────────────────

/** The truck's current primary driver (displacement rules live server-side). */
export const currentPrimaryDriverUuid = (truck: TruckRead): string =>
  (truck.assigned_drivers ?? []).find((driver) => driver.is_primary)?.uuid ??
  truck.assigned_drivers?.[0]?.uuid ??
  "";

export const toAssignmentFormValues = (truck: TruckRead): EditTruckAssignmentFormValues => ({
  primary_driver_uuid: currentPrimaryDriverUuid(truck),
  fleet_manager_uuid: truck.fleet_manager?.uuid ?? "",
  home_site_uuid: truck.home_site?.uuid ?? "",
});

/**
 * The home site's slice of the truck PATCH: a different site → its uuid, a
 * cleared one → `null`, untouched → nothing (so a save never re-writes it).
 */
export const diffHomeSite = (
  truck: TruckRead,
  values: Pick<EditTruckAssignmentFormValues, "home_site_uuid">,
): Pick<TruckUpdate, "home_site_uuid"> => {
  const current = truck.home_site?.uuid ?? "";
  const next = values.home_site_uuid;
  if (next === current) return {};
  return { home_site_uuid: next === "" ? null : next };
};

// ── Specifications (flat HERE truck-legal routing fields on the truck PATCH) ─

const toFieldText = (value: number | null | undefined): string =>
  value == null ? "" : String(value);

/** `text` is already trimmed (see `diffSpecificationsValues`). */
const toNumberOrNull = (text: string): number | null => (text === "" ? null : Number(text));

/** The numeric spec fields — each one is text in the form and a number on the PATCH. */
const NUMERIC_SPEC_FIELDS = [
  "fuel_tank_capacity",
  "gross_weight_lbs",
  "empty_weight_lbs",
  "weight_per_axle_lbs",
  "height_in",
  "width_in",
  "length_in",
  "axle_count",
  "tire_count",
  "registered_weight_lbs",
] as const satisfies ReadonlyArray<keyof EditTruckSpecificationsFormValues & keyof TruckUpdate>;

/** The select's "Not set" and an empty field are the same thing: no vehicle type. */
const vehicleTypeOf = (value: string): string => (isVehicleType(value) ? value : "");

export const toSpecificationsFormValues = (
  truck: TruckRead,
): EditTruckSpecificationsFormValues => ({
  fuel_tank_capacity: toFieldText(truck.fuel_tank_capacity),
  // A type the form does not know (a future one) seeds as "not set" rather
  // than failing the form's enum — and is left alone unless the user picks one.
  vehicle_type: vehicleTypeOf(
    truck.vehicle_type ?? "",
  ) as EditTruckSpecificationsFormValues["vehicle_type"],
  gross_weight_lbs: toFieldText(truck.gross_weight_lbs),
  empty_weight_lbs: toFieldText(truck.empty_weight_lbs),
  weight_per_axle_lbs: toFieldText(truck.weight_per_axle_lbs),
  height_in: toFieldText(truck.height_in),
  width_in: toFieldText(truck.width_in),
  length_in: toFieldText(truck.length_in),
  axle_count: toFieldText(truck.axle_count),
  tire_count: toFieldText(truck.tire_count),
  cab_type: truck.cab_type ?? "",
  registered_weight_lbs: toFieldText(truck.registered_weight_lbs),
  in_service_on: truck.in_service_on ?? "",
  has_roof_fairing: toTriState(truck.has_roof_fairing),
});

export const diffSpecificationsValues = (
  truck: TruckRead,
  values: EditTruckSpecificationsFormValues,
): TruckUpdate => {
  const source = toSpecificationsFormValues(truck);
  const patch: TruckUpdate = {};
  for (const field of NUMERIC_SPEC_FIELDS) {
    // Save reads `getValues()`, the text as typed: the schema's `.trim()` only
    // validates. Untrimmed, " " would be sent as `Number(" ")` — a real 0.
    const text = values[field].trim();
    if (text !== source[field]) patch[field] = toNumberOrNull(text);
  }
  const vehicleType = vehicleTypeOf(values.vehicle_type);
  // "Not set" on a truck that has none is no change; picked over a set one it clears.
  if (vehicleType !== source.vehicle_type) {
    patch.vehicle_type = orNull(vehicleType) as TruckUpdateVehicleType;
  }
  if (values.cab_type !== source.cab_type) {
    patch.cab_type = orNull(values.cab_type) as TruckUpdateCabType;
  }
  if (values.in_service_on !== source.in_service_on) {
    patch.in_service_on = orNull(values.in_service_on);
  }
  if (values.has_roof_fairing !== source.has_roof_fairing) {
    patch.has_roof_fairing = fromTriState(values.has_roof_fairing);
  }
  return patch;
};
