import { z } from "zod";

import { companyUuidSchema } from "@/shared/tenancy";

import type {
  FuelStopCreate,
  AppFuelPlanningSchemasFuelFuelStopRead,
  FuelStopUpdate,
} from "@/shared/api/generated/models";

const optionalNumeric = (message: string) =>
  z
    .string()
    .trim()
    .refine((v) => v === "" || !Number.isNaN(Number(v)), message);

/**
 * BAC-333 manual create/edit form. All inputs are strings (empty = not set);
 * payload mappers below translate to the API's null/omit semantics.
 */
const fuelStopFieldsSchema = z.object({
  /**
   * The company the stop is added to (fuel stops are per company). Required
   * on create under several selected companies; the edit form ignores it — a
   * stop never moves company.
   */
  company_uuid: companyUuidSchema(false),
  // Identity + name can never be cleared (backend 422s) — hence min(1).
  fuel_stop_id: z.string().trim().min(1, "Stop ID is required"),
  station_name: z.string().trim().min(1, "Station name is required"),
  chain: z.string().trim(),
  street_address: z.string().trim(),
  city: z.string().trim(),
  state: z.string().trim(),
  zip: z.string().trim(),
  lat: optionalNumeric("Latitude must be a number"),
  lng: optionalNumeric("Longitude must be a number"),
  current_price: z
    .string()
    .trim()
    .refine((v) => {
      if (v === "") return true;
      const n = Number(v);
      return !Number.isNaN(n) && n >= 0 && n <= 99.999;
    }, "Price must be between 0 and 99.999"),
});

/** Backend rule: lat/lng move together — one alone is a 422. */
const coordinatesMoveTogether = (values: { lat: string; lng: string }, ctx: z.RefinementCtx) => {
  if ((values.lat === "") !== (values.lng === "")) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: [values.lat === "" ? "lat" : "lng"],
      message: "Latitude and longitude must be set together",
    });
  }
};

/** The edit form: every field of the stop, the company left as it is. */
export const fuelStopFormSchema = fuelStopFieldsSchema.superRefine(coordinatesMoveTogether);

/**
 * The create form: the same fields plus the target company, which must be
 * chosen under several selected companies (`CompanyField` presets the one
 * company otherwise, so the rule only ever shows when the user has to pick).
 */
export const fuelStopCreateFormSchema = fuelStopFieldsSchema
  .extend({ company_uuid: companyUuidSchema(true) })
  .superRefine(coordinatesMoveTogether);

export type FuelStopFormValues = z.infer<typeof fuelStopFormSchema>;

export function fuelStopToFormValues(
  stop: AppFuelPlanningSchemasFuelFuelStopRead | null,
): FuelStopFormValues {
  return {
    company_uuid: "",
    fuel_stop_id: stop?.fuel_stop_id ?? "",
    station_name: stop?.station_name ?? "",
    chain: stop?.chain ?? "",
    street_address: stop?.street_address ?? "",
    city: stop?.city ?? "",
    state: stop?.state ?? "",
    zip: stop?.zip ?? "",
    lat: stop?.lat != null ? String(stop.lat) : "",
    lng: stop?.lng != null ? String(stop.lng) : "",
    current_price: stop?.current_price != null ? String(stop.current_price) : "",
  };
}

/**
 * The create body without the company: the dialog adds `company_uuid` through
 * `withCompanyUuid`, which sends it only when it is not the one selected company.
 */
export function fuelStopFormValuesToCreate(values: FuelStopFormValues): FuelStopCreate {
  return {
    fuel_stop_id: values.fuel_stop_id,
    station_name: values.station_name,
    ...(values.chain ? { chain: values.chain } : {}),
    ...(values.street_address ? { street_address: values.street_address } : {}),
    ...(values.city ? { city: values.city } : {}),
    ...(values.state ? { state: values.state } : {}),
    ...(values.zip ? { zip: values.zip } : {}),
    ...(values.lat !== "" && values.lng !== ""
      ? { lat: Number(values.lat), lng: Number(values.lng) }
      : {}),
    ...(values.current_price !== "" ? { current_price: Number(values.current_price) } : {}),
  };
}

/**
 * PATCH is a diff against the loaded stop: omitted = untouched, explicit null =
 * clear. Returns null when nothing changed — an empty PATCH body is a 422, so
 * the dialog must not send it.
 */
export function fuelStopFormValuesToUpdate(
  values: FuelStopFormValues,
  initial: AppFuelPlanningSchemasFuelFuelStopRead,
): FuelStopUpdate | null {
  const patch: FuelStopUpdate = {};

  if (values.fuel_stop_id !== initial.fuel_stop_id) patch.fuel_stop_id = values.fuel_stop_id;
  if (values.station_name !== initial.station_name) patch.station_name = values.station_name;

  const clearable = ["chain", "street_address", "city", "state", "zip"] as const;
  for (const field of clearable) {
    const next = values[field] || null;
    if (next !== (initial[field] ?? null)) patch[field] = next;
  }

  // Coordinates only ever move as a pair (schema guarantees both-or-none).
  const nextLat = values.lat === "" ? null : Number(values.lat);
  const nextLng = values.lng === "" ? null : Number(values.lng);
  if (nextLat !== (initial.lat ?? null) || nextLng !== (initial.lng ?? null)) {
    patch.lat = nextLat;
    patch.lng = nextLng;
  }

  // Price history is append-only: an emptied field means "no correction",
  // never "clear" (backend 422s a null price anyway).
  if (values.current_price !== "") {
    const nextPrice = Number(values.current_price);
    if (nextPrice !== (initial.current_price ?? null)) patch.current_price = nextPrice;
  }

  return Object.keys(patch).length > 0 ? patch : null;
}

/** The 409 `detail` object on a `fuel_stop_id` collision (BAC-333). */
export interface FuelStopConflictDetail {
  message: string;
  fuel_stop_id: string;
  existing_uuid: string;
  existing_is_deleted: boolean;
}

/** Digs the structured 409 detail out of an ApiError, if that's what this is. */
export function parseFuelStopConflict(error: unknown): FuelStopConflictDetail | null {
  if (typeof error !== "object" || error === null) return null;
  const statusCode = (error as { statusCode?: unknown }).statusCode;
  if (statusCode !== 409) return null;
  const original = (error as { originalError?: unknown }).originalError;
  const detail = (original as { response?: { data?: { detail?: unknown } } })?.response?.data
    ?.detail;
  if (
    typeof detail === "object" &&
    detail !== null &&
    typeof (detail as { existing_uuid?: unknown }).existing_uuid === "string"
  ) {
    return detail as unknown as FuelStopConflictDetail;
  }
  return null;
}
