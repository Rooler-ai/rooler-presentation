/**
 * Record ⇄ form-values mapper and Save-time diff builder for the trailer detail
 * page's edit mode — same convention as the truck page's
 * `features/trucks/lib/truck-edit-forms.ts`: Save only sends fields that
 * actually changed.
 */

import type { TrailerRead, TrailerStatus, TrailerUpdate } from "@/shared/api/generated/models";
import { fromTriState, toTriState } from "@/shared/lib/tri-state";
import type {
  EditTrailerAssignmentFormValues,
  EditTrailerDetailsFormValues,
  EditTrailerSpecificationsFormValues,
} from "@/shared/schemas";

const orNull = (value: string): string | null => (value === "" ? null : value);

/** `""` ⇄ null-ish source comparison: both empty means unchanged. */
const changed = (current: string | null | undefined, next: string) => (current ?? "") !== next;

export const toTrailerDetailsFormValues = (trailer: TrailerRead): EditTrailerDetailsFormValues => ({
  trailer_number: trailer.trailer_number ?? "",
  make: trailer.make ?? "",
  model: trailer.model ?? "",
  year: trailer.year == null ? "" : String(trailer.year),
  vin: trailer.vin ?? "",
  plate_number: trailer.plate_number ?? "",
  state: trailer.state ?? "",
  color: trailer.color ?? "",
  status: trailer.status ?? "",
});

export const diffTrailerDetailsValues = (
  trailer: TrailerRead,
  values: EditTrailerDetailsFormValues,
): TrailerUpdate => {
  const patch: TrailerUpdate = {};
  if (changed(trailer.trailer_number, values.trailer_number)) {
    patch.trailer_number = values.trailer_number;
  }
  if (changed(trailer.make, values.make)) patch.make = orNull(values.make);
  if (changed(trailer.model, values.model)) patch.model = orNull(values.model);
  const currentYear = trailer.year == null ? "" : String(trailer.year);
  if (values.year !== currentYear) {
    patch.year = values.year === "" ? null : Number(values.year);
  }
  if (changed(trailer.vin, values.vin)) patch.vin = orNull(values.vin);
  if (changed(trailer.plate_number, values.plate_number)) {
    patch.plate_number = orNull(values.plate_number);
  }
  if (changed(trailer.state, values.state)) patch.state = orNull(values.state);
  if (changed(trailer.color, values.color)) patch.color = orNull(values.color);
  if (values.status !== "" && values.status !== trailer.status) {
    patch.status = values.status as TrailerStatus;
  }
  return patch;
};

export const isEmptyPatch = (patch: object): boolean => Object.keys(patch).length === 0;

// ── Assignment (primary driver + fleet manager, BAC-320) ─────────────────────

/** The trailer's current primary driver (displacement rules live server-side). */
export const currentPrimaryDriverUuid = (trailer: TrailerRead): string =>
  (trailer.assigned_drivers ?? []).find((driver) => driver.is_primary)?.uuid ??
  trailer.assigned_drivers?.[0]?.uuid ??
  "";

export const toAssignmentFormValues = (trailer: TrailerRead): EditTrailerAssignmentFormValues => ({
  primary_driver_uuid: currentPrimaryDriverUuid(trailer),
  fleet_manager_uuid: trailer.fleet_manager?.uuid ?? "",
  home_site_uuid: trailer.home_site?.uuid ?? "",
});

/**
 * The home site's slice of the trailer PATCH: a different site → its uuid, a
 * cleared one → `null`, untouched → nothing (so a save never re-writes it).
 */
export const diffHomeSite = (
  trailer: TrailerRead,
  values: Pick<EditTrailerAssignmentFormValues, "home_site_uuid">,
): Pick<TrailerUpdate, "home_site_uuid"> => {
  const current = trailer.home_site?.uuid ?? "";
  const next = values.home_site_uuid;
  if (next === current) return {};
  return { home_site_uuid: next === "" ? null : next };
};

/**
 * The fleet manager's slice of the trailer PATCH — three outcomes, not two:
 *
 * - picked a different manager → send the uuid
 * - cleared one that existed  → send `null`
 * - untouched (or cleared when there was none) → send **nothing**
 *
 * The third is the one worth guarding: folding it into "send null" would
 * re-write the field on every save, and folding it into "send the value" would
 * make clearing impossible.
 */
export const diffFleetManager = (
  trailer: TrailerRead,
  values: EditTrailerAssignmentFormValues,
): Pick<TrailerUpdate, "fleet_manager_uuid"> => {
  const current = trailer.fleet_manager?.uuid ?? "";
  const next = values.fleet_manager_uuid;

  if (next !== current && next !== "") return { fleet_manager_uuid: next };
  if (next === "" && trailer.fleet_manager) return { fleet_manager_uuid: null };
  return {};
};

// ── Specifications + Aerodynamics (flat spec fields on the trailer PATCH) ────

const toFieldText = (value: number | null | undefined): string =>
  value == null ? "" : String(value);

/** The numeric spec fields — each one is text in the form and a whole number on the PATCH. */
const NUMERIC_SPEC_FIELDS = [
  "height_in",
  "width_in",
  "length_in",
  "axle_count",
  "tire_count",
  "empty_weight_lbs",
  "kingpin_to_rear_axle_in",
] as const satisfies ReadonlyArray<keyof EditTrailerSpecificationsFormValues & keyof TrailerUpdate>;

export const toTrailerSpecificationsFormValues = (
  trailer: TrailerRead,
): EditTrailerSpecificationsFormValues => ({
  height_in: toFieldText(trailer.height_in),
  width_in: toFieldText(trailer.width_in),
  length_in: toFieldText(trailer.length_in),
  axle_count: toFieldText(trailer.axle_count),
  tire_count: toFieldText(trailer.tire_count),
  empty_weight_lbs: toFieldText(trailer.empty_weight_lbs),
  kingpin_to_rear_axle_in: toFieldText(trailer.kingpin_to_rear_axle_in),
  has_side_skirts: toTriState(trailer.has_side_skirts),
  has_tail_fairing: toTriState(trailer.has_tail_fairing),
});

/** Only the spec fields that changed; an emptied figure and "Unknown" clear with `null`. */
export const diffTrailerSpecificationsValues = (
  trailer: TrailerRead,
  values: EditTrailerSpecificationsFormValues,
): TrailerUpdate => {
  const source = toTrailerSpecificationsFormValues(trailer);
  const patch: TrailerUpdate = {};
  for (const field of NUMERIC_SPEC_FIELDS) {
    // Save reads `getValues()`, the text as typed: the schema's `.trim()` only
    // validates. Untrimmed, " " would be sent as `Number(" ")` — a real 0.
    const text = values[field].trim();
    if (text !== source[field]) patch[field] = text === "" ? null : Number(text);
  }
  if (values.has_side_skirts !== source.has_side_skirts) {
    patch.has_side_skirts = fromTriState(values.has_side_skirts);
  }
  if (values.has_tail_fairing !== source.has_tail_fairing) {
    patch.has_tail_fairing = fromTriState(values.has_tail_fairing);
  }
  return patch;
};
