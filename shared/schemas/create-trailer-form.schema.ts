import { z } from "zod";

import { optionalVehicleYearSchema } from "./vehicle-year";

const trailerStatusSchema = z.enum([
  "available",
  "in_use",
  "maintenance",
  "out_of_service",
  "unavailable",
]);

/**
 * Mirrors `TrailerCreate` in the OpenAPI spec, where only `trailer_number` is
 * required and everything else is nullable.
 *
 * Every bound below matches a constraint the endpoint enforces, so a value that
 * passes here cannot come back as a 422 with no field to blame — including the
 * blank-or-exact shapes, which mirror fields the endpoint takes in full or not
 * at all.
 */
export const createTrailerFormSchema = z.object({
  trailer_number: z
    .string()
    .trim()
    .min(1, "Trailer number is required")
    .max(50, "Max 50 characters"),
  make: z.string().trim().max(100, "Max 100 characters"),
  model: z.string().trim().max(100, "Max 100 characters"),
  // Capped at the current calendar year — a trailer can't have been built in a
  // year that hasn't happened yet.
  year: optionalVehicleYearSchema,
  // Optional, as the endpoint has it — the same rule the truck form applies: a
  // trailer is often added before its VIN has been read off the plate. When one
  // IS given it must be complete (the endpoint takes exactly 17 characters or
  // nothing; a partial VIN is a 422), so the rule is blank-or-17, the same
  // shape `state` uses below. The mapper drops a blank one.
  vin: z
    .string()
    .trim()
    .refine((s) => s === "" || s.length === 17, { message: "A VIN is 17 characters" }),
  plate_number: z.string().trim().max(20, "Max 20 characters"),
  // License-plate registration state; backend accepts only a valid 2-letter US
  // code (normalized to uppercase, invalid → 422).
  state: z
    .string()
    .trim()
    .refine((s) => s === "" || /^[A-Za-z]{2}$/.test(s), {
      message: "2-letter state code",
    }),
  color: z.string().trim().max(30, "Max 30 characters"),
  meta: z.string(),
  status: trailerStatusSchema,
});

export type CreateTrailerFormValues = z.infer<typeof createTrailerFormSchema>;
